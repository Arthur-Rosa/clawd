import { useEffect, useRef } from 'react';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { useAgentStore, type AgentInfo } from '../store/agentStore';

interface TerminalDataEvent { id: string; data: string; }

// Strip ALL ANSI/VT escape sequences including cursor movement, erase, colors
function stripAnsi(s: string): string {
  return s
    .replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '') // CSI sequences: colors, cursor movement, erase
    .replace(/\x1b\][^\x07\x1b]*(\x07|\x1b\\)/g, '') // OSC sequences
    .replace(/\x1b[^[\]]/g, '')              // Other ESC sequences
    .replace(/\r/g, '\n');                   // CR → LF so we don't miss newlines
}

// ── Pattern extraction ────────────────────────────────────────────────────────

interface SubAgentEntry {
  taskName: string;
  toolUses?: number;
  tokens?: string;
  status?: string;
}

/**
 * Scan the full stripped text buffer and extract all sub-agent entries.
 * Works on the full buffer so in-place cursor updates don't break parsing.
 */
function extractSubAgents(text: string): SubAgentEntry[] {
  const entries: SubAgentEntry[] = [];

  // Split into lines, keep track of position for ⎿ association
  const lines = text.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Match ├─ or └─ sub-agent line
    const agentMatch = line.match(/[├└]─\s+(.+)/);
    if (!agentMatch) continue;

    const rest = agentMatch[1];

    // Split on · to get name vs stats
    const dotParts = rest.split('·');
    const taskName = dotParts[0].trim();
    if (!taskName) continue;

    // Parse stats
    const toolMatch = rest.match(/(\d+)\s+tool\s+use/i);
    const tokenMatch = rest.match(/([\d.]+k?)\s+tokens/i);

    // Look ahead for ⎿ status on next non-empty line
    let status: string | undefined;
    for (let j = i + 1; j < Math.min(i + 4, lines.length); j++) {
      const nextLine = lines[j].trim();
      const statusMatch = nextLine.match(/⎿\s+(.+)/);
      if (statusMatch) {
        status = statusMatch[1].trim();
        break;
      }
      // Stop looking if we hit another sub-agent line
      if (nextLine.match(/[├└]─/)) break;
    }

    entries.push({
      taskName,
      toolUses: toolMatch ? parseInt(toolMatch[1], 10) : undefined,
      tokens: tokenMatch ? tokenMatch[1] : undefined,
      status,
    });
  }

  return entries;
}

// ── Status detection ──────────────────────────────────────────────────────────

/**
 * Detect whether the last meaningful output indicates Claude is waiting for
 * user input (status → 'waiting') or actively running (status → 'running').
 *
 * Claude Code patterns when waiting:
 *  - Line starting with "? " (inquirer-style prompt)
 *  - Line containing "›" or "❯" (input cursor)
 *  - Line matching "Do you want to…" confirmations
 */
function detectAgentStatus(text: string): 'running' | 'idle' {
  // Look at the last ~300 chars (recent output only)
  const tail = text.slice(-300);
  const lines = tail.split('\n').map(l => l.trim()).filter(Boolean);

  for (let i = lines.length - 1; i >= Math.max(0, lines.length - 6); i--) {
    const line = lines[i];
    if (!line) continue;

    // Inquirer / Claude Code interactive prompt: "? Some question"
    if (/^\?\s+\S/.test(line)) return 'idle';

    // Input cursor characters
    if (line.includes('›') || line.includes('❯')) return 'idle';

    // Common confirmation patterns
    if (/do you want to/i.test(line) || /\(y\/n\)/i.test(line) || /\(yes\/no\)/i.test(line)) return 'idle';

    // If we see active output markers, it's still running
    if (line.startsWith('⏺') || line.startsWith('●') || line.startsWith('↓') || line.startsWith('↑')) return 'running';
  }

  return 'running';
}

// ── Hook ──────────────────────────────────────────────────────────────────────

let subAgentCounter = 0;

// Rolling stripped-text buffer per terminal — survives across effect re-runs
const strippedBuffers = new Map<string, string>();
const BUFFER_MAX = 8000;

export function useSubAgentDetector(agentId: string | null, terminalId: string | null) {
  const processedRef = useRef(new Set<string>()); // track taskNames already created

  useEffect(() => {
    if (!agentId || !terminalId) return;

    if (!strippedBuffers.has(terminalId)) {
      strippedBuffers.set(terminalId, '');
    }

    const unlisteners: UnlistenFn[] = [];

    listen<TerminalDataEvent>('terminal:data', (event) => {
      if (event.payload.id !== terminalId) return;

      // atob returns a binary (Latin-1) string — decode bytes as UTF-8 so
      // multi-byte characters like ├, └, ⎿, ›, ❯ are preserved correctly.
      const binary = atob(event.payload.data);
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      const decoded = new TextDecoder('utf-8').decode(bytes);
      const stripped = stripAnsi(decoded);

      // Accumulate into rolling buffer
      const prev = strippedBuffers.get(terminalId) ?? '';
      const next = (prev + stripped).slice(-BUFFER_MAX);
      strippedBuffers.set(terminalId, next);

      // Extract all sub-agent entries from the full buffer
      const entries = extractSubAgents(next);

      // Debug — log every chunk so we can see what's arriving
      console.log('[SAD] chunk:', JSON.stringify(stripped.slice(0, 200)));
      if (next.includes('├') || next.includes('└') || next.includes('⏺') || next.includes('Running')) {
        console.log('[SAD] buffer tail:', JSON.stringify(next.slice(-600)));
        console.log('[SAD] entries:', entries);
      }

      const { addSubAgent, updateAgent, agents, setStatus } = useAgentStore.getState();

      // Update parent agent status based on terminal output patterns
      const parentAgent = agents.find((a) => a.id === agentId);
      if (parentAgent && parentAgent.parentId === null) {
        const detectedStatus = detectAgentStatus(next);
        if (detectedStatus !== parentAgent.status) {
          setStatus(agentId, detectedStatus);
        }
      }

      if (entries.length === 0) return;

      for (const entry of entries) {
        const { taskName, toolUses, tokens, status } = entry;

        // Find existing sub-agent with this taskName under this parent
        const existing = agents.find(
          (a) => a.parentId === agentId && a.taskName === taskName
        );

        if (existing) {
          // Update stats if changed
          updateAgent(existing.id, {
            toolUses,
            tokens,
            ...(status ? { subAgentStatus: status } : {}),
          });
        } else if (!processedRef.current.has(taskName)) {
          // New sub-agent
          processedRef.current.add(taskName);
          subAgentCounter += 1;
          const subId = `sub-${agentId}-${subAgentCounter}`;
          const sub: AgentInfo = {
            id: subId,
            name: `Agent ${subAgentCounter}`,
            taskName,
            model: 'claude',
            status: 'running',
            terminalId, // shares parent terminal
            parentId: agentId,
            subAgentIds: [],
            toolUses,
            tokens,
            subAgentStatus: status,
          };
          addSubAgent(agentId, sub);
        }
      }
    }).then((fn) => unlisteners.push(fn));

    return () => {
      unlisteners.forEach((fn) => fn());
    };
  }, [agentId, terminalId]);
}
