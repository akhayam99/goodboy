import type { SessionId } from '@goodboy/types';
import { ArrowUpRight, LayoutGrid } from '@goodboy/ui/icons';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { NAMES } from '../../../shared/utils/names';
import type { ObjectKindDefinition, TerminalTabActionTarget } from '../types';
import { VERBS } from '../../../shared/utils/verbs';

type TerminalSendOutputFacts = {
  readonly label: string;
  readonly blockedReason: string | null;
  readonly onSend: () => void;
};

export type TerminalTabFacts = {
  readonly path: string | null;
  readonly isWorkspace: boolean;
  readonly sessionId: SessionId | null;
  readonly onOpenSession: () => void;
  readonly sendOutput?: TerminalSendOutputFacts;
  readonly onOpenPage?: () => void;
  readonly dockPlace?: TerminalDockPlaceFacts;
};

type TerminalDockPlaceFacts = {
  readonly label: string;
  readonly onMove: () => void;
};

export const TERMINAL_TAB_KIND: ObjectKindDefinition<TerminalTabActionTarget, TerminalTabFacts> = {
  noun: 'terminal',
  facts: ({ target }) => target.facts,
  actions: [
    {
      id: 'terminalTab.openSession',
      label: 'Open session',
      icon: CONCEPT_ICONS.sessions,
      group: 'open',
      when: ({ facts }) => facts.sessionId !== null,
      run: ({ facts }) => facts.onOpenSession(),
    },
    {
      id: 'terminalTab.openFullPage',
      label: NAMES.openFullPage,
      icon: ArrowUpRight,
      group: 'open',
      when: ({ facts }) => facts.onOpenPage !== undefined,
      run: ({ facts }) => facts.onOpenPage?.(),
    },
    {
      id: 'terminalTab.moveDockPlace',
      label: ({ facts }) => facts.dockPlace?.label ?? 'Move Terminal to the bottom',
      icon: LayoutGrid,
      group: 'open',
      when: ({ facts }) => facts.dockPlace !== undefined,
      run: ({ facts }) => facts.dockPlace?.onMove(),
    },
    {
      id: 'terminalTab.sendLastOutput',
      label: ({ facts }) => facts.sendOutput?.label ?? 'Send last output to the agent',
      icon: CONCEPT_ICONS.agents,
      group: 'act',
      when: ({ facts }) => facts.sendOutput !== undefined,
      blockedReason: ({ facts }) => facts.sendOutput?.blockedReason ?? null,
      run: ({ facts }) => facts.sendOutput?.onSend(),
    },
    {
      id: 'terminalTab.copyPath',
      label: ({ facts }) =>
        facts.isWorkspace ? VERBS.copyFolderPath.label : VERBS.copyWorktreePath.label,
      icon: VERBS.copyWorktreePath.icon,
      group: 'copy',
      when: ({ facts }) => facts.path !== null,
      run: async ({ facts, env }) => {
        if (facts.path === null) {
          return;
        }
        await env.copyText({ text: facts.path });
      },
    },
  ],
};
