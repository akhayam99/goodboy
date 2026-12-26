import { Clock, EyeOff, ShieldCheck } from '@goodboy/ui/icons';
import type { MailActionTarget, ObjectKindDefinition } from '../types';

export type MailFacts = {
  readonly senderName: string;
  readonly onLater: () => Promise<void>;
  readonly onCheckSender: () => void;
  readonly onHideSender: () => Promise<void>;
};

export const MAIL_KIND: ObjectKindDefinition<MailActionTarget, MailFacts> = {
  noun: 'mail',
  facts: ({ target }) => target.facts,
  actions: [
    {
      id: 'mail.later',
      label: 'Bring back tomorrow at 9:00',
      icon: Clock,
      group: 'act',
      when: () => true,
      run: ({ facts }) => facts.onLater(),
    },
    {
      id: 'mail.checkSender',
      label: 'Check sender',
      icon: ShieldCheck,
      group: 'act',
      when: () => true,
      run: ({ facts }) => facts.onCheckSender(),
    },
    {
      id: 'mail.hideSender',
      label: ({ facts }) => `Hide ${facts.senderName}`,
      icon: EyeOff,
      group: 'act',
      when: () => true,
      run: ({ facts }) => facts.onHideSender(),
    },
  ],
};
