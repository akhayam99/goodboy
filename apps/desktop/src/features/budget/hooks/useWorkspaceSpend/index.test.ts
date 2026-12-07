// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('../../budget', async () =>
  (await import('../../../../store/storyHarness')).budgetModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { BudgetRule, IsoDateTime } from '@goodboy/types';
import { aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../store/storyHarness';
import { useWorkspaceSpend } from './index';

const workspace = aWorkspace({ name: 'Harborline', slug: 'harborline' });

const typedString = <Value extends string>({ value }: { readonly value: string }): Value =>
  JSON.parse(JSON.stringify(value));

const anthropicRule: BudgetRule = {
  id: 'rule-1',
  provider: 'anthropic',
  period: 'monthly',
  capUsd: 50,
  alertThresholdPct: 80,
  extraTokensBudget: null,
  createdAt: typedString<IsoDateTime>({ value: '2026-09-11T10:00:00.000Z' }),
};

let useAppStore: StoryStore;
let persisted: ReadonlyArray<BudgetRule> = [];

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  persisted = [anthropicRule];
  storySpies.invokeBudgetRuleList.mockImplementation(async () => persisted);
  storySpies.invokeBudgetRuleUpsert.mockImplementation(async (rule: BudgetRule) => {
    persisted = [...persisted.filter((entry) => entry.id !== rule.id), rule];
  });
  storySpies.invokeBudgetRuleDelete.mockImplementation(async (...args: ReadonlyArray<unknown>) => {
    persisted = persisted.filter((entry) => entry.id !== args[0]);
  });
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    budgetRules: persisted,
  });
});

afterEach(cleanup);

describe('useWorkspaceSpend provider limits', () => {
  it('updates a provider limit in place and keeps the warn share', async () => {
    const { result } = renderHook(() => useWorkspaceSpend({ sinceMs: null }));

    await act(async () => {
      await result.current.saveProviderCap({ provider: 'anthropic', capUsd: 75 });
    });

    expect(useAppStore.getState().budgetRules).toEqual([{ ...anthropicRule, capUsd: 75 }]);
  });

  it('writes the limit and the warn share in one rule update', async () => {
    const { result } = renderHook(() => useWorkspaceSpend({ sinceMs: null }));

    await act(async () => {
      await result.current.saveProviderCap({
        provider: 'anthropic',
        capUsd: 60,
        thresholdPct: 90,
      });
    });

    expect(useAppStore.getState().budgetRules).toEqual([
      { ...anthropicRule, capUsd: 60, alertThresholdPct: 90 },
    ]);
  });

  it('starts a new limit at 80 percent when no share is given', async () => {
    persisted = [];
    useAppStore.setState({ budgetRules: [] });
    const { result } = renderHook(() => useWorkspaceSpend({ sinceMs: null }));

    await act(async () => {
      await result.current.saveProviderCap({ provider: 'codex', capUsd: 40 });
    });

    const [rule] = useAppStore.getState().budgetRules;
    expect(useAppStore.getState().budgetRules).toHaveLength(1);
    expect(rule).toMatchObject({
      provider: 'codex',
      period: 'monthly',
      capUsd: 40,
      alertThresholdPct: 80,
    });
  });

  it('removes the limit of a provider', async () => {
    const { result } = renderHook(() => useWorkspaceSpend({ sinceMs: null }));

    await act(async () => {
      await result.current.removeProviderCap({ provider: 'anthropic' });
    });

    expect(persisted).toEqual([]);
  });
});
