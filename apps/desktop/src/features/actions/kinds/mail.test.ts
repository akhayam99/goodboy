import { describe, expect, it, vi } from 'vitest';
import { resolveActions } from '../resolveActions';
import type { ActionEnv } from '../types';
import { MAIL_KIND, type MailFacts } from './mail';

const ENV: ActionEnv = {
  getState: () => {
    throw new Error('the mail menu reads no store');
  },
  showToast: vi.fn(),
  copyText: async () => undefined,
  origin: 'overflow',
  anchorKey: null,
  viewing: null,
};

const factsOf = (): MailFacts => ({
  senderName: 'Nora Vale',
  onLater: vi.fn(async () => undefined),
  onCheckSender: vi.fn(),
  onHideSender: vi.fn(async () => undefined),
});

describe('the menu of a mail', () => {
  it('offers later, the sender check and hiding the sender by name', () => {
    const resolved = resolveActions({ definitions: MAIL_KIND.actions, facts: factsOf() });

    expect(resolved.map((action) => action.label)).toEqual([
      'Bring back tomorrow at 9:00',
      'Check sender',
      'Hide Nora Vale',
    ]);
  });

  it('runs each row on its own mail', async () => {
    const facts = factsOf();
    for (const action of MAIL_KIND.actions) {
      await action.run({ facts, env: ENV, choice: null });
    }

    expect(facts.onLater).toHaveBeenCalledOnce();
    expect(facts.onCheckSender).toHaveBeenCalledOnce();
    expect(facts.onHideSender).toHaveBeenCalledOnce();
  });
});
