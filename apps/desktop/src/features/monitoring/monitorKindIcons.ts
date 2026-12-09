import { Bot, Cpu, Globe, Play, SquareTerminal, type IconGlyph } from '@goodboy/ui/icons';
import type { MonitorItemKind } from './monitorItem';

export const MONITOR_KIND_ICONS = {
  server: Globe,
  script: Play,
  terminal: SquareTerminal,
  agent: Bot,
  process: Cpu,
} as const satisfies Record<MonitorItemKind, IconGlyph>;

export const MONITOR_KIND_WORDS = {
  server: 'Server',
  script: 'Script',
  terminal: 'Terminal',
  agent: 'Agent',
  process: 'Process',
} as const satisfies Record<MonitorItemKind, string>;
