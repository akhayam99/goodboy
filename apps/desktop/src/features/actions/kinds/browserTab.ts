import { Eye, EyeOff, Pin, PinOff, X } from '@goodboy/ui/icons';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import type { BrowserTabActionTarget, ObjectKindDefinition } from '../types';

export type BrowserTabFacts = {
  readonly isSendShown: boolean;
  readonly sendLabel: string;
  readonly sendBlockedReason: string | null;
  readonly onSend: () => void;
  readonly lendLabel: string;
  readonly isLent: boolean;
  readonly isLendShown: boolean;
  readonly onLend: () => void;
  readonly pinLabel: string;
  readonly isPin: boolean;
  readonly isPinShown: boolean;
  readonly onTogglePin: () => void;
  readonly isCloseShown: boolean;
  readonly onClose: () => void;
};

export const BROWSER_TAB_KIND: ObjectKindDefinition<BrowserTabActionTarget, BrowserTabFacts> = {
  noun: 'tab',
  facts: ({ target }) => target.facts,
  actions: [
    {
      id: 'browserTab.sendToAgent',
      label: ({ facts }) => facts.sendLabel,
      icon: CONCEPT_ICONS.agents,
      group: 'act',
      shortcut: 'browser.sendToAgent',
      when: ({ facts }) => facts.isSendShown,
      blockedReason: ({ facts }) => facts.sendBlockedReason,
      run: ({ facts }) => facts.onSend(),
    },
    {
      id: 'browserTab.lendToLead',
      label: ({ facts }) => facts.lendLabel,
      icon: Eye,
      iconOf: ({ facts }) => (facts.isLent ? EyeOff : Eye),
      group: 'act',
      when: ({ facts }) => facts.isLendShown,
      run: ({ facts }) => facts.onLend(),
    },
    {
      id: 'browserTab.pin',
      label: ({ facts }) => facts.pinLabel,
      icon: Pin,
      iconOf: ({ facts }) => (facts.isPin ? PinOff : Pin),
      group: 'act',
      shortcut: 'browser.pin',
      when: ({ facts }) => facts.isPinShown,
      run: ({ facts }) => facts.onTogglePin(),
    },
    {
      id: 'browserTab.close',
      label: 'Close tab',
      icon: X,
      group: 'act',
      when: ({ facts }) => facts.isCloseShown,
      run: ({ facts }) => facts.onClose(),
    },
  ],
};
