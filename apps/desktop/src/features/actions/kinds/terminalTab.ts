import type { SessionId } from '@goodboy/types';
import { PanelBottom, PanelRight } from '@goodboy/ui/icons';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import type { ObjectKindDefinition, TerminalTabActionTarget } from '../types';
import { VERBS } from '../../../shared/utils/verbs';

type TerminalSendOutputFacts = {
  readonly label: string;
  readonly blockedReason: string | null;
  readonly onSend: () => void;
};

type TerminalSplitFacts = {
  readonly onSplitRight: () => void;
  readonly onSplitDown: () => void;
};

export type TerminalTabFacts = {
  readonly path: string | null;
  readonly isWorkspace: boolean;
  readonly sessionId: SessionId | null;
  readonly onOpenSession: () => void;
  readonly sendOutput?: TerminalSendOutputFacts;
  readonly split?: TerminalSplitFacts;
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
      id: 'terminalTab.sendLastOutput',
      label: ({ facts }) => facts.sendOutput?.label ?? 'Send last output to the agent',
      icon: CONCEPT_ICONS.agents,
      group: 'act',
      when: ({ facts }) => facts.sendOutput !== undefined,
      blockedReason: ({ facts }) => facts.sendOutput?.blockedReason ?? null,
      run: ({ facts }) => facts.sendOutput?.onSend(),
    },
    {
      id: 'terminalTab.splitRight',
      label: 'Split shell right',
      icon: PanelRight,
      group: 'act',
      when: ({ facts }) => facts.split !== undefined,
      run: ({ facts }) => facts.split?.onSplitRight(),
    },
    {
      id: 'terminalTab.splitDown',
      label: 'Split shell down',
      icon: PanelBottom,
      group: 'act',
      when: ({ facts }) => facts.split !== undefined,
      run: ({ facts }) => facts.split?.onSplitDown(),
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
