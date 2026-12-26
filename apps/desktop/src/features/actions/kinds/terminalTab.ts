import type { SessionId } from '@goodboy/types';
import { PanelBottom, PanelRight, Pencil, RotateCcw, X } from '@goodboy/ui/icons';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import type { ObjectKindDefinition, TerminalTabActionTarget } from '../types';
import { VERBS } from '../../../shared/utils/verbs';

type TerminalSendOutputFacts = {
  readonly label: string;
  readonly blockedReason: string | null;
  readonly onSend: () => void;
};

export type TerminalTabVerbs = {
  readonly onRestart: (() => void) | null;
  readonly onRename: () => void;
  readonly onClose: () => void;
};

type TerminalSplitFacts = {
  readonly onSplitRight: () => void;
  readonly onSplitDown: () => void;
};

export type TerminalTabFacts = {
  readonly path: string | null;
  readonly sessionId: SessionId | null;
  readonly onOpenSession: () => void;
  readonly sendOutput?: TerminalSendOutputFacts;
  readonly split?: TerminalSplitFacts;
  readonly verbs?: TerminalTabVerbs;
};

export const TERMINAL_TAB_KIND: ObjectKindDefinition<TerminalTabActionTarget, TerminalTabFacts> = {
  noun: 'terminal',
  facts: ({ target }) => target.facts,
  actions: [
    {
      id: 'terminalTab.restart',
      label: 'Restart',
      icon: RotateCcw,
      group: 'next',
      when: ({ facts }) => facts.verbs !== undefined && facts.verbs.onRestart !== null,
      run: ({ facts }) => facts.verbs?.onRestart?.(),
    },
    {
      id: 'terminalTab.openSession',
      label: 'Open session',
      icon: CONCEPT_ICONS.sessions,
      group: 'open',
      placement: 'palette',
      when: ({ facts }) => facts.sessionId !== null,
      run: ({ facts }) => facts.onOpenSession(),
    },
    {
      id: 'terminalTab.sendLastOutput',
      label: ({ facts }) => facts.sendOutput?.label ?? 'Send last output to the agent',
      icon: CONCEPT_ICONS.agents,
      group: 'act',
      when: ({ facts }) =>
        facts.sendOutput !== undefined && (facts.verbs?.onRestart ?? null) === null,
      blockedReason: ({ facts }) => facts.sendOutput?.blockedReason ?? null,
      run: ({ facts }) => facts.sendOutput?.onSend(),
    },
    {
      id: 'terminalTab.rename',
      label: 'Rename',
      icon: Pencil,
      group: 'act',
      when: ({ facts }) => facts.verbs !== undefined,
      run: ({ facts }) => facts.verbs?.onRename(),
    },
    {
      id: 'terminalTab.splitRight',
      label: 'Split right',
      icon: PanelRight,
      group: 'act',
      when: ({ facts }) => facts.split !== undefined,
      run: ({ facts }) => facts.split?.onSplitRight(),
    },
    {
      id: 'terminalTab.splitDown',
      label: 'Split down',
      icon: PanelBottom,
      group: 'act',
      when: ({ facts }) => facts.split !== undefined,
      run: ({ facts }) => facts.split?.onSplitDown(),
    },
    {
      id: 'terminalTab.copyPath',
      ...VERBS.copyPath,
      group: 'copy',
      when: ({ facts }) => facts.path !== null,
      run: async ({ facts, env }) => {
        if (facts.path === null) {
          return;
        }
        await env.copyText({ text: facts.path });
      },
    },
    {
      id: 'terminalTab.close',
      label: 'Close tab',
      icon: X,
      group: 'stop',
      when: ({ facts }) => facts.verbs !== undefined,
      run: ({ facts }) => facts.verbs?.onClose(),
    },
  ],
};
