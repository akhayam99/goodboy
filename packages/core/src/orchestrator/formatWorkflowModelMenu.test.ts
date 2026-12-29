import { afterEach, describe, expect, it } from 'vitest';
import { brandId, type CustomProviderId, type IsoDateTime } from '@goodboy/types';
import { setCustomProviders } from '../providers/custom/customCatalog';
import { defaultHiddenModels } from '../providers/weights/defaultHiddenModels';
import {
  formatWorkflowModelMenu,
  UNASSESSED_PROFILE_LABEL,
  WORKFLOW_MODEL_MENU_BUDGET,
} from './formatWorkflowModelMenu';
import { orchestratorModelPool } from './orchestratorModelPool';
import type { OrchestratorModelOption } from './types';
import type { WorkflowRoutingAvailabilitySnapshot } from './workflowRoutingAvailability';

type MissingParams = {
  readonly options: ReadonlyArray<OrchestratorModelOption>;
  readonly menu: string;
};

const everythingConnected: WorkflowRoutingAvailabilitySnapshot = {
  connectedProviders: [
    'anthropic',
    'codex',
    'cursor',
    'gemini',
    'opencode',
    'openrouter',
    'moonshot',
  ],
  coolingDownProviders: [],
  budgetBlockedProviders: [],
  isSessionBudgetBlocked: false,
  isRunBudgetBlocked: false,
  nowMs: 0,
};

const option = (overrides: Partial<OrchestratorModelOption> = {}): OrchestratorModelOption => ({
  provider: 'anthropic',
  model: 'test-model',
  label: 'Test Model',
  efforts: ['low', 'high'],
  taskTypes: [],
  preferredDifficulty: [],
  contextWindow: 200000,
  price: null,
  ...overrides,
});

afterEach(() => {
  setCustomProviders({ providers: [] });
});

describe('formatWorkflowModelMenu', () => {
  it('all available identities survive the size budget', () => {
    const options = orchestratorModelPool({ availability: everythingConnected, hidden: null });
    const menu = formatWorkflowModelMenu({ options });

    expect(options.length).toBeGreaterThan(0);
    expect(menu.length).toBeLessThanOrEqual(WORKFLOW_MODEL_MENU_BUDGET);
    options.forEach((entry) => {
      expect(menu).toContain(`${entry.provider}/${entry.model}`);
      const efforts = entry.efforts.length === 0 ? 'no effort control' : entry.efforts.join(',');
      expect(menu).toContain(`${entry.provider}/${entry.model} efforts ${efforts}`);
    });
  });

  it('keeps every identity and its efforts when the budget forces detail out', () => {
    const options = [
      option({
        provider: 'codex',
        model: 'alpha',
        efforts: ['low', 'high'],
        contextWindow: 400000,
      }),
      option({
        provider: 'anthropic',
        model: 'beta',
        efforts: [],
        price: { inputPerMtok: 3, outputPerMtok: 15 },
      }),
    ];
    const menu = formatWorkflowModelMenu({ options, budget: 80 });

    expect(menu).toBe('codex/alpha efforts low,high\nanthropic/beta efforts no effort control');
    expect(menu).not.toContain('ctx');
    expect(menu).not.toContain('$');
  });

  it('drops price before it drops the profile', () => {
    const options = [
      option({
        provider: 'codex',
        model: 'alpha',
        taskTypes: ['implementation'],
        preferredDifficulty: ['standard'],
        price: { inputPerMtok: 1.25, outputPerMtok: 10 },
      }),
    ];
    const full = formatWorkflowModelMenu({ options });
    const trimmed = formatWorkflowModelMenu({ options, budget: full.length - 1 });

    expect(full).toContain('$1.25/$10');
    expect(trimmed).toContain('imp|st');
    expect(trimmed).not.toContain('$1.25/$10');
  });

  it('renders a model nobody assessed as unassessed rather than inventing strengths', () => {
    const menu = formatWorkflowModelMenu({
      options: [option({ provider: 'moonshot', model: 'kimi', taskTypes: [] })],
    });

    expect(menu).toContain(`moonshot/kimi efforts low,high ${UNASSESSED_PROFILE_LABEL}`);
    expect(menu).toContain(
      `A model marked ${UNASSESSED_PROFILE_LABEL} has no reviewed routing profile`,
    );
  });

  it('says a price this build does not know is unknown rather than zero', () => {
    const menu = formatWorkflowModelMenu({ options: [option({ price: null })] });

    expect(menu).toContain('price unknown');
    expect(menu).not.toContain('$0');
  });

  it('cuts the rows over the budget and says how many it left out', () => {
    const options = Array.from({ length: 40 }, (_entry, index) =>
      option({ model: `model-with-a-long-identity-${index}` }),
    );

    const menu = formatWorkflowModelMenu({ options, budget: 200 });
    const lines = menu.split('\n');

    expect(menu.length).toBeLessThanOrEqual(200);
    expect(lines[0]).toBe('anthropic/model-with-a-long-identity-0 efforts low,high');
    expect(lines.at(-1)).toBe(`${40 - (lines.length - 1)} more models are on and not listed here.`);
  });

  it('takes the rows out of the longest list, so 200 added models never push out the others', () => {
    const provider = {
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
    };
    const small = {
      ...provider,
      id: brandId<CustomProviderId>({ value: 'prov-northwind' }),
      name: 'Northwind',
      models: [{ ...provider.models[0]!, id: 'northwind-small', label: 'northwind-small' }],
    };
    setCustomProviders({ providers: [provider, small] });
    const availability = {
      ...everythingConnected,
      connectedProviders: [...everythingConnected.connectedProviders, 'custom' as const],
    };
    const usual = orchestratorModelPool({ availability, hidden: defaultHiddenModels() });
    const allOn = orchestratorModelPool({ availability, hidden: null });

    const usualMenu = formatWorkflowModelMenu({ options: usual });
    const allOnMenu = formatWorkflowModelMenu({ options: allOn });

    const isBig = (entry: OrchestratorModelOption) => entry.model.startsWith('prov-harborline/');
    const missing = ({ options, menu }: MissingParams) =>
      options.filter(
        (entry) => !isBig(entry) && !menu.includes(`${entry.provider}/${entry.model} efforts`),
      );
    expect(usual.filter(isBig)).toHaveLength(200);
    expect(usual.some((entry) => entry.model === 'prov-northwind/northwind-small')).toBe(true);
    expect(missing({ options: usual, menu: usualMenu })).toEqual([]);
    expect(
      new Set(missing({ options: allOn, menu: allOnMenu }).map((entry) => entry.provider)),
    ).toEqual(new Set(['cursor', 'openrouter']));
    for (const menu of [usualMenu, allOnMenu]) {
      expect(menu.length).toBeLessThanOrEqual(WORKFLOW_MODEL_MENU_BUDGET);
      expect(menu).toMatch(/\n\d+ more models are on and not listed here\.$/);
    }
  });
});
