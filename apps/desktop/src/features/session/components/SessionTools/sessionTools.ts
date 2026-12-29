import type { SystemThing } from '../../../../shared/platform/offers';
import { NAMES } from '../../../../shared/utils/names';
import type { IconGlyph } from '@goodboy/ui/icons';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import type { ShortcutId } from '../../../../shared/keyboard/registry';
import type { ClusterPane } from '../../panes/clusterPane';
import { ASSISTANT_NAME } from '../../../voice/ASSISTANT_NAME';
import { isOffered } from '../../../../shared/platform/isOffered';

export type RailToolId = ClusterPane | 'ask' | 'assistant';

export type SessionTool = {
  readonly pane: RailToolId;
  readonly icon: IconGlyph;
  readonly label: string;
  readonly meaning: string;
  readonly shortcut?: ShortcutId;
  readonly needs?: SystemThing;
};

export const RAIL_TOOLS: ReadonlyArray<SessionTool> = [
  {
    pane: 'terminal',
    icon: CONCEPT_ICONS.terminal,
    label: NAMES.terminal,
    meaning: 'A shell on this branch or workspace.',
    shortcut: 'terminal.studio',
  },
  {
    pane: 'browser',
    icon: CONCEPT_ICONS.browser,
    label: NAMES.browser,
    meaning: 'A page you keep open next to your work.',
    shortcut: 'browser.address',
    needs: 'browserPane',
  },
  {
    pane: 'monitoring',
    icon: CONCEPT_ICONS.monitoring,
    label: NAMES.monitoring,
    meaning: 'What your sessions run: processes, ports, CPU, memory and disk.',
    needs: 'monitoring',
  },
  {
    pane: 'ask',
    icon: CONCEPT_ICONS.ask,
    label: NAMES.askAgent,
    meaning: 'Ask about where you are, in Chat.',
    shortcut: 'ask.open',
  },
  {
    pane: 'assistant',
    icon: CONCEPT_ICONS.voice,
    label: ASSISTANT_NAME,
    meaning: `Tell the app what to do, in words${isOffered({ thing: 'talking' }) ? ' or by voice' : ''}.`,
    shortcut: 'assistant.open',
  },
];
