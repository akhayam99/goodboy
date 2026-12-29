import { afterEach, describe, expect, it } from 'vitest';
import { setCustomProviders } from '@goodboy/core/providers';
import { brandId, type CustomProviderId, type IsoDateTime } from '@goodboy/types';
import { composeChildRoutingPrompt } from './composeChildRoutingPrompt';

afterEach(() => {
  setCustomProviders({ providers: [] });
});

describe('composeChildRoutingPrompt', () => {
  it('still gives a Scout its menu when an added provider has 200 models on', () => {
    setCustomProviders({
      providers: [
        {
          id: brandId<CustomProviderId>({ value: 'prov-harborline' }),
          name: 'Harborline gateway',
          baseUrl: 'https://llm.harborline.dev/v1',
          createdAt: brandId<IsoDateTime>({ value: '2026-12-05T09:00:00.000Z' }),
          models: Array.from({ length: 200 }, (_entry, index) => ({
            id: `harborline-internal/settlement-reconciliation-large-${index}`,
            label: `Settlement ${index}`,
            isEnabled: true,
            inputPerMtok: null,
            outputPerMtok: null,
          })),
        },
      ],
    });

    const prompt = composeChildRoutingPrompt({
      role: 'scout',
      availability: {
        connectedProviders: ['anthropic', 'custom'],
        coolingDownProviders: [],
        budgetBlockedProviders: [],
        isSessionBudgetBlocked: false,
        isRunBudgetBlocked: false,
        nowMs: 0,
      },
      hidden: {},
    });

    const menu = prompt.slice(prompt.indexOf('anthropic/'));
    expect(menu.length).toBeLessThanOrEqual(8000);
    expect(menu).toContain('custom/prov-harborline/harborline-internal/settlement');
    expect(menu).toMatch(/\n\d+ more models are on and not listed here\.$/);
  });
});
