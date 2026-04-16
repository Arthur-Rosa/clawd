import { useEffect } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';
import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';

interface TerminalDataEvent { id: string; data: string; }
interface TerminalClosedEvent { id: string; }

// ── Persistent instance cache ─────────────────────────────────────────────────
// Each terminal lives here for its entire lifetime.
// term.element is moved between React containers — open() is called only once.

interface CachedTerminal {
  term: Terminal;
  fitAddon: FitAddon;
  dataUnlisten: UnlistenFn | null;
  closedUnlisten: UnlistenFn | null;
}

const cache = new Map<string, CachedTerminal>();

function getOrCreate(terminalId: string): CachedTerminal {
  if (cache.has(terminalId)) return cache.get(terminalId)!;

  const term = new Terminal({
    theme: {
      background: '#0d0d0d', foreground: '#e8e8e8',
      cursor: '#00ff88', cursorAccent: '#0d0d0d',
      selectionBackground: 'rgba(68,136,255,0.3)',
      black: '#1a1a1a',    red: '#ff4444',      green: '#00ff88',
      yellow: '#ff6b35',   blue: '#4488ff',     magenta: '#cc88ff',
      cyan: '#44ddff',     white: '#e8e8e8',
      brightBlack: '#555', brightRed: '#ff6666', brightGreen: '#44ffaa',
      brightYellow: '#ff9955', brightBlue: '#66aaff', brightMagenta: '#ddaaff',
      brightCyan: '#66eeff',   brightWhite: '#ffffff',
    },
    fontFamily: "'Geist Mono', 'JetBrains Mono', monospace",
    fontSize: 13,
    lineHeight: 1.4,
    cursorBlink: true,
    cursorStyle: 'block',
    allowProposedApi: true,
    scrollback: 10000,
  });

  const fitAddon = new FitAddon();
  term.loadAddon(fitAddon);
  term.loadAddon(new WebLinksAddon());

  // Initialize xterm into a hidden off-screen div so term.element is created.
  // We will move term.element into the real container in useTerminal().
  const initDiv = document.createElement('div');
  initDiv.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:800px;height:400px;';
  document.body.appendChild(initDiv);
  term.open(initDiv);             // open() called ONCE — creates term.element
  document.body.removeChild(initDiv);
  // term.element is now detached but alive

  const entry: CachedTerminal = { term, fitAddon, dataUnlisten: null, closedUnlisten: null };
  cache.set(terminalId, entry);

  // Persistent data listener — lives until process exits
  listen<TerminalDataEvent>('terminal:data', (event) => {
    if (event.payload.id !== terminalId) return;
    const binary = atob(event.payload.data);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    term.write(bytes);
  }).then((fn) => { entry.dataUnlisten = fn; });

  // Persistent closed listener
  listen<TerminalClosedEvent>('terminal:closed', (event) => {
    if (event.payload.id !== terminalId) return;
    term.write('\r\n\x1b[2m[process exited]\x1b[0m\r\n');
    // Full teardown when process exits
    entry.dataUnlisten?.();
    entry.closedUnlisten?.();
    term.dispose();
    cache.delete(terminalId);
  }).then((fn) => { entry.closedUnlisten = fn; });

  return entry;
}

// ── Hook ──────────────────────────────────────────────────────────────────────

export function useTerminal(
  terminalId: string | null,
  container: HTMLDivElement | null,
) {
  useEffect(() => {
    if (!container || !terminalId) return;

    const { term, fitAddon } = getOrCreate(terminalId);

    // Move xterm's element into this React container.
    // If it was somewhere else (or detached), this physically relocates it.
    if (term.element) container.appendChild(term.element);
    requestAnimationFrame(() => fitAddon.fit());

    // onData: send keystrokes to this terminal's PTY — re-registered each mount
    const dataDisposable = term.onData((data) => {
      invoke('write_terminal', { id: terminalId, data }).catch(console.error);
    });

    const resizeObserver = new ResizeObserver(() => fitAddon.fit());
    resizeObserver.observe(container);

    return () => {
      dataDisposable.dispose();
      resizeObserver.disconnect();
      // Detach element from this container — it stays alive in the cache
      if (term.element?.parentElement === container) {
        container.removeChild(term.element);
      }
    };
  }, [terminalId, container]);
}
