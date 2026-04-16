import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Tabs from '@radix-ui/react-tabs';
import * as Switch from '@radix-ui/react-switch';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
}

// ── Radix Switch ──────────────────────────────────────────────────────────

function Toggle({ checked, onCheckedChange }: { checked: boolean; onCheckedChange: (v: boolean) => void }) {
  return (
    <Switch.Root
      checked={checked}
      onCheckedChange={onCheckedChange}
      className="w-8 h-4 rounded-full outline-none cursor-pointer transition-all duration-150 ease-in-out"
      style={{
        background: checked ? 'var(--accent)' : 'var(--bg-tertiary)',
        border: '1px solid var(--border-strong)',
      }}
    >
      <Switch.Thumb
        className="block w-3 h-3 bg-white rounded-full transition-transform duration-150 ease-in-out"
        style={{
          transform: checked ? 'translateX(18px)' : 'translateX(2px)',
        }}
      />
    </Switch.Root>
  );
}

// ── Shared layout primitives ──────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p
      className="text-[11px] uppercase tracking-widest mb-3 mt-6 first:mt-0 flex items-center justify-between"
      style={{ color: 'var(--text-muted)' }}
    >
      {children}
    </p>
  );
}

function SettingRow({
  title,
  description,
  children,
  last,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  last?: boolean;
}) {
  return (
    <div
      className="flex justify-between items-start gap-6 py-3 transition-all duration-150"
      style={{ borderBottom: last ? 'none' : '1px solid var(--border)' }}
    >
      <div className="min-w-0">
        <p className="text-[13px] font-mono" style={{ color: 'var(--text-primary)' }}>
          {title}
        </p>
        {description && (
          <p className="text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--text-muted)' }}>
            {description}
          </p>
        )}
      </div>
      <div className="flex-shrink-0 flex items-center">{children}</div>
    </div>
  );
}

function OptionGroup({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex gap-0.5">
      {options.map((o) => (
        <button
          key={o}
          onClick={() => onChange(o)}
          className="px-3 py-1 text-[12px] font-mono rounded transition-all duration-150 ease-in-out"
          style={{
            background: value === o ? 'var(--bg-hover)' : 'transparent',
            border: `1px solid ${value === o ? 'var(--border-strong)' : 'transparent'}`,
            color: value === o ? 'var(--text-primary)' : 'var(--text-muted)',
          }}
          onMouseEnter={(e) => {
            if (value !== o) (e.currentTarget as HTMLElement).style.color = 'var(--text-secondary)';
          }}
          onMouseLeave={(e) => {
            if (value !== o) (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)';
          }}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

function KeyBadge({ keys }: { keys: string }) {
  return (
    <span
      className="px-1.5 py-0.5 text-[11px] font-mono rounded"
      style={{
        background: 'var(--bg-tertiary)',
        border: '1px solid var(--border-strong)',
        color: 'var(--text-secondary)',
      }}
    >
      {keys}
    </span>
  );
}

// ── Appearance tab ────────────────────────────────────────────────────────

function AppearanceTab() {
  const [theme, setTheme] = useState('Dark');
  const [lang, setLang] = useState('English');
  const [fontScale, setFontScale] = useState('2');
  const [fontFamily, setFontFamily] = useState('JetBrains Mono');
  const [termFontSize, setTermFontSize] = useState('2');
  const [lineHeight, setLineHeight] = useState('1.4');
  const [focusOnClick, setFocusOnClick] = useState(true);

  const scales = [11, 12, 13, 15, 17];
  const lineHeights = ['1', '1.1', '1.2', '1.3', '1.4', '1.5', '1.6', '1.8'];

  return (
    <div>
      <SectionLabel>Application</SectionLabel>

      <SettingRow title="Theme">
        <OptionGroup options={['Light', 'Dark', 'System']} value={theme} onChange={setTheme} />
      </SettingRow>

      <SettingRow title="Language">
        <OptionGroup options={['Português', 'English']} value={lang} onChange={setLang} />
      </SettingRow>

      <SettingRow title="Font scale">
        <div className="flex gap-0.5 items-end">
          {scales.map((size, i) => {
            const active = fontScale === String(i);
            return (
              <button
                key={i}
                onClick={() => setFontScale(String(i))}
                className="w-7 h-7 flex items-center justify-center rounded transition-all duration-150"
                style={{
                  fontSize: size,
                  color: active ? 'var(--accent)' : 'var(--text-muted)',
                  background: active ? 'var(--accent-dim)' : 'transparent',
                }}
              >
                A
              </button>
            );
          })}
        </div>
      </SettingRow>

      <SettingRow title="Font family" last>
        <OptionGroup
          options={['System', 'Geist Mono', 'JetBrains Mono', 'Fira Code']}
          value={fontFamily}
          onChange={setFontFamily}
        />
      </SettingRow>

      <SectionLabel>Terminal</SectionLabel>

      <SettingRow title="Font size">
        <div className="flex gap-0.5 items-end">
          {scales.map((size, i) => {
            const active = termFontSize === String(i);
            return (
              <button
                key={i}
                onClick={() => setTermFontSize(String(i))}
                className="w-7 h-7 flex items-center justify-center rounded transition-all duration-150"
                style={{
                  fontSize: size,
                  color: active ? 'var(--accent)' : 'var(--text-muted)',
                  background: active ? 'var(--accent-dim)' : 'transparent',
                }}
              >
                A
              </button>
            );
          })}
        </div>
      </SettingRow>

      <SettingRow title="Line height">
        <div className="flex gap-0.5 flex-wrap justify-end max-w-xs">
          {lineHeights.map((lh) => (
            <button
              key={lh}
              onClick={() => setLineHeight(lh)}
              className="px-2 py-0.5 text-[11px] font-mono rounded transition-all duration-150"
              style={{
                color: lineHeight === lh ? 'var(--accent)' : 'var(--text-muted)',
                background: lineHeight === lh ? 'var(--accent-dim)' : 'transparent',
              }}
            >
              {lh}
            </button>
          ))}
        </div>
      </SettingRow>

      <SettingRow
        title="Focus on click"
        description="Focus the terminal when clicking inside it"
        last
      >
        <Toggle checked={focusOnClick} onCheckedChange={setFocusOnClick} />
      </SettingRow>
    </div>
  );
}

// ── Agents tab ────────────────────────────────────────────────────────────

const AGENTS_DEFAULT = [
  { name: 'Claude', command: 'claude', enabled: true },
  { name: 'Gemini', command: 'gemini', enabled: false },
  { name: 'Codex', command: 'codex', enabled: false },
  { name: 'Cline', command: 'cline', enabled: false },
];

function AgentsTab() {
  const [agents, setAgents] = useState(AGENTS_DEFAULT);
  const [summarizer, setSummarizer] = useState('Disabled');
  const [trackTokens, setTrackTokens] = useState(false);

  return (
    <div>
      <SectionLabel>
        <span>Agent Tools</span>
        <button
          className="normal-case tracking-normal text-[11px] transition-all duration-150"
          style={{ color: 'var(--text-muted)' }}
          onMouseEnter={(e) => ((e.target as HTMLElement).style.color = 'var(--accent)')}
          onMouseLeave={(e) => ((e.target as HTMLElement).style.color = 'var(--text-muted)')}
        >
          Detect
        </button>
      </SectionLabel>

      {agents.map((agent, idx) => (
        <div
          key={agent.name}
          className="flex items-center justify-between py-3 transition-all duration-150"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <div>
            <span className="text-[13px] font-mono font-semibold mr-2" style={{ color: 'var(--text-primary)' }}>
              {agent.name}
            </span>
            <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
              {agent.command}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              className="text-[11px] font-mono transition-all duration-150"
              style={{ color: 'var(--text-muted)' }}
              onMouseEnter={(e) => ((e.target as HTMLElement).style.color = 'var(--accent)')}
              onMouseLeave={(e) => ((e.target as HTMLElement).style.color = 'var(--text-muted)')}
            >
              Edit
            </button>
            <Toggle
              checked={agent.enabled}
              onCheckedChange={(v) =>
                setAgents((prev) => prev.map((a, i) => (i === idx ? { ...a, enabled: v } : a)))
              }
            />
          </div>
        </div>
      ))}

      <button
        className="mt-3 text-[12px] font-mono transition-all duration-150"
        style={{ color: 'var(--text-muted)' }}
        onMouseEnter={(e) => ((e.target as HTMLElement).style.color = 'var(--text-secondary)')}
        onMouseLeave={(e) => ((e.target as HTMLElement).style.color = 'var(--text-muted)')}
      >
        + Add tool
      </button>

      <SectionLabel>Auto-Summarization</SectionLabel>
      <SettingRow title="Summarizer tool" description="Automatically summarize long agent outputs">
        <OptionGroup
          options={['Disabled', 'On idle', 'Always']}
          value={summarizer}
          onChange={setSummarizer}
        />
      </SettingRow>

      <SectionLabel>Token Tracking</SectionLabel>
      <SettingRow title="Track token usage" description="Count tokens consumed per session" last>
        <Toggle checked={trackTokens} onCheckedChange={setTrackTokens} />
      </SettingRow>
    </div>
  );
}

// ── Hotkeys tab ───────────────────────────────────────────────────────────

const HOTKEYS: Record<string, { action: string; keys: string }[]> = {
  GENERAL: [
    { action: 'Command palette', keys: '⌘K' },
    { action: 'Settings', keys: '⌘,' },
    { action: 'Toggle sidebar', keys: '⌘\\' },
  ],
  TABS: [
    { action: 'New terminal', keys: '⌘T' },
    { action: 'New agent', keys: '⌘E' },
  ],
  NAVIGATION: [
    { action: 'Jump to agent 1', keys: '⌘1' },
    { action: 'Jump to agent 2', keys: '⌘2' },
    { action: 'Jump to agent 3', keys: '⌘3' },
    { action: 'Jump to agent 4', keys: '⌘4' },
    { action: 'Jump to agent 5', keys: '⌘5' },
    { action: 'Jump to agent 6', keys: '⌘6' },
    { action: 'Jump to agent 7', keys: '⌘7' },
    { action: 'Jump to agent 8', keys: '⌘8' },
  ],
};

function HotkeysTab() {
  return (
    <div>
      {Object.entries(HOTKEYS).map(([section, rows]) => (
        <div key={section}>
          <SectionLabel>{section}</SectionLabel>
          {rows.map((row, i) => (
            <div
              key={row.action}
              className="flex justify-between items-center py-3 transition-all duration-150"
              style={{ borderBottom: i < rows.length - 1 ? '1px solid var(--border)' : 'none' }}
            >
              <span className="text-[13px] font-mono" style={{ color: 'var(--text-primary)' }}>
                {row.action}
              </span>
              <KeyBadge keys={row.keys} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

// ── Integrations tab ──────────────────────────────────────────────────────

const MCP_TOOLS = ['spawn_agent', 'kill_agent', 'list_agents', 'get_status', 'write_input', 'notify'];

function IntegrationsTab() {
  const [claudeEnabled, setClaudeEnabled] = useState(false);
  const [geminiEnabled, setGeminiEnabled] = useState(false);
  const [portMode, setPortMode] = useState('Random');
  const [customPort, setCustomPort] = useState('3284');

  return (
    <div>
      <SectionLabel>MCP Server</SectionLabel>

      <SettingRow
        title="Enable for Claude Code"
        description="Exposes clawd tools to Claude Code via MCP stdio transport"
      >
        <Toggle checked={claudeEnabled} onCheckedChange={setClaudeEnabled} />
      </SettingRow>

      {claudeEnabled && (
        <p className="text-[11px] font-mono pb-3" style={{ color: 'var(--accent)' }}>
          ✓ MCP server active — add to ~/.claude.json to connect
        </p>
      )}

      <SettingRow
        title="Enable for Gemini"
        description="Exposes clawd tools to Gemini CLI via MCP"
      >
        <Toggle checked={geminiEnabled} onCheckedChange={setGeminiEnabled} />
      </SettingRow>

      <SettingRow title="Port" description="Port used for SSE transport">
        <div className="flex flex-col gap-2 items-end">
          <OptionGroup options={['Random', 'Custom']} value={portMode} onChange={setPortMode} />
          {portMode === 'Custom' && (
            <input
              type="text"
              value={customPort}
              onChange={(e) => setCustomPort(e.target.value)}
              className="w-20 text-[12px] font-mono px-2 py-1 rounded outline-none transition-all duration-150"
              style={{
                background: 'var(--bg-tertiary)',
                border: '1px solid var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            />
          )}
        </div>
      </SettingRow>

      <div className="mt-2">
        <p
          className="text-[11px] uppercase tracking-widest mb-2"
          style={{ color: 'var(--text-muted)' }}
        >
          Available Tools
        </p>
        <div className="flex flex-wrap gap-1.5">
          {MCP_TOOLS.map((tool) => (
            <span
              key={tool}
              className="px-2 py-0.5 text-[11px] font-mono rounded"
              style={{
                background: 'var(--bg-tertiary)',
                border: '1px solid var(--border)',
                color: 'var(--text-muted)',
              }}
            >
              {tool}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Modal ─────────────────────────────────────────────────────────────────

export function SettingsModal({ open, onClose }: Props) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-50 flex items-center justify-center transition-all duration-150"
          style={{ background: 'rgba(0,0,0,0.6)' }}
        >
          <Dialog.Content
            className="flex flex-col rounded-lg overflow-hidden transition-all duration-150"
            style={{
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-strong)',
              width: 720,
              maxHeight: '80vh',
            }}
            onOpenAutoFocus={(e) => e.preventDefault()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 pt-5 pb-4 flex-shrink-0">
              <div className="flex items-center gap-3">
                <Dialog.Title
                  className="text-[15px] font-mono font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Settings
                </Dialog.Title>
                <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                  esc to close
                </span>
              </div>
              <Dialog.Close asChild>
                <button
                  className="p-1 rounded transition-all duration-150"
                  style={{ color: 'var(--text-muted)' }}
                  onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.color = 'var(--text-secondary)')}
                  onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.color = 'var(--text-muted)')}
                >
                  <X size={15} />
                </button>
              </Dialog.Close>
            </div>

            {/* Tabs */}
            <Tabs.Root defaultValue="appearance" className="flex flex-col flex-1 overflow-hidden">
              <Tabs.List
                className="flex px-6 flex-shrink-0"
                style={{ borderBottom: '1px solid var(--border)' }}
              >
                {(['appearance', 'agents', 'hotkeys', 'integrations'] as const).map((tab) => (
                  <Tabs.Trigger
                    key={tab}
                    value={tab}
                    className="mr-5 pb-2.5 px-0 text-[12px] font-mono capitalize transition-all duration-150 ease-in-out border-b-2 border-transparent outline-none"
                    style={{ color: 'var(--text-muted)' }}
                    onMouseEnter={(e) => {
                      const el = e.currentTarget as HTMLElement;
                      if (!el.dataset.state || el.dataset.state !== 'active')
                        el.style.color = 'var(--text-secondary)';
                    }}
                    onMouseLeave={(e) => {
                      const el = e.currentTarget as HTMLElement;
                      if (!el.dataset.state || el.dataset.state !== 'active')
                        el.style.color = 'var(--text-muted)';
                    }}
                    data-active-style="color: var(--accent); border-color: var(--accent);"
                  >
                    {tab.charAt(0).toUpperCase() + tab.slice(1)}
                  </Tabs.Trigger>
                ))}
              </Tabs.List>

              <div className="flex-1 overflow-y-auto px-6 py-5">
                <Tabs.Content value="appearance"><AppearanceTab /></Tabs.Content>
                <Tabs.Content value="agents"><AgentsTab /></Tabs.Content>
                <Tabs.Content value="hotkeys"><HotkeysTab /></Tabs.Content>
                <Tabs.Content value="integrations"><IntegrationsTab /></Tabs.Content>
              </div>
            </Tabs.Root>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
