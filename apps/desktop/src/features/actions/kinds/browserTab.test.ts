import { describe, expect, it, vi } from 'vitest';
import { BROWSER_TAB_KIND, type BrowserTabFacts } from './browserTab';

type FactsParams = Partial<BrowserTabFacts>;

const factsOf = (overrides: FactsParams): BrowserTabFacts => ({
  isSendShown: true,
  sendLabel: 'Add to message',
  sendBlockedReason: null,
  onSend: vi.fn(),
  lendLabel: 'Lend this tab to the Lead',
  isLent: false,
  isLendShown: true,
  onLend: vi.fn(),
  pinLabel: 'Pin to payments-api',
  isPin: false,
  isPinShown: true,
  onTogglePin: vi.fn(),
  isCloseShown: true,
  onClose: vi.fn(),
  ...overrides,
});

const idsOf = ({ facts }: { readonly facts: BrowserTabFacts }): ReadonlyArray<string> =>
  BROWSER_TAB_KIND.actions.filter((action) => action.when({ facts })).map((action) => action.id);

describe('the browser tab menu', () => {
  it('offers send, lend, pin and close on the shown tab of a project', () => {
    expect(idsOf({ facts: factsOf({}) })).toEqual([
      'browserTab.sendToAgent',
      'browserTab.lendToLead',
      'browserTab.pin',
      'browserTab.close',
    ]);
  });

  it('offers only send, lend and close on a tab that is not shown', () => {
    expect(idsOf({ facts: factsOf({ isPinShown: false }) })).toEqual([
      'browserTab.sendToAgent',
      'browserTab.lendToLead',
      'browserTab.close',
    ]);
  });

  it('drops send and pin while a visit is open', () => {
    expect(idsOf({ facts: factsOf({ isSendShown: false, isPinShown: false }) })).toEqual([
      'browserTab.lendToLead',
      'browserTab.close',
    ]);
  });

  it('keeps a pinned tab open and offers to unpin it', () => {
    const facts = factsOf({
      isPin: true,
      pinLabel: 'Unpin from payments-api',
      isCloseShown: false,
    });
    expect(idsOf({ facts })).toEqual([
      'browserTab.sendToAgent',
      'browserTab.lendToLead',
      'browserTab.pin',
    ]);
  });

  it('blocks send with its reason and ties pin to its shortcut', () => {
    const facts = factsOf({ sendBlockedReason: 'Reading the page' });
    const send = BROWSER_TAB_KIND.actions.find((action) => action.id === 'browserTab.sendToAgent');
    const pin = BROWSER_TAB_KIND.actions.find((action) => action.id === 'browserTab.pin');
    expect(send?.blockedReason?.({ facts })).toBe('Reading the page');
    expect(pin?.shortcut).toBe('browser.pin');
  });
});
