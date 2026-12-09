// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { EMPTY_DURATION_HISTORY, type DurationHistory } from '@goodboy/core/estimates';
import { brandId, type AgentId, type MeasuredTurnSpan } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../store/storyHarness';
import { estimateKeyOf } from '../../../workTreeModel/agentWorkTime';
import { WorkTimeContext, type WorkTimeSource } from '../../../workTreeModel/workTimeSource';
import { agentKindPalette } from '../../../session/agent-kind';
import { AgentsCardStrip } from '.';
import type { AgentsCardSegmentSpec } from './AgentsCardSegment';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const CHILD = brandId<AgentId>({ value: 'agent-implementer' });
const MINUTE_MS = 60_000;
const START = Date.parse('2026-10-16T09:00:00.000Z');

const KEY = estimateKeyOf({
  role: 'implementer',
  provider: 'anthropic',
  model: 'claude-sonnet-5-5',
  effort: null,
  size: null,
});

const HISTORY: DurationHistory = {
  ...EMPTY_DURATION_HISTORY,
  steps: [8, 8, 8, 8, 8].map((minutes) => ({
    role: 'implementer',
    provider: 'anthropic',
    model: 'claude-sonnet-5-5',
    effort: null,
    activeMs: minutes * MINUTE_MS,
    costUsd: 1,
    endedAtMs: START + 29 * MINUTE_MS,
  })),
  orchestratedRuns: [],
};

const spanOf = (): MeasuredTurnSpan => ({
  agentId: CHILD,
  parentAgentId: null,
  agentStatus: null,
  workflowRunId: null,
  isOrchestratedRunDone: false,
  stepRole: 'implementer',
  provider: 'anthropic',
  model: 'claude-sonnet-5-5',
  effort: null,
  startedAtMs: START,
  endedAtMs: START + 2 * MINUTE_MS,
  endReason: 'succeeded',
  costUsd: null,
  touchedMountIds: null,
});

const sourceOf = ({ history }: { readonly history: DurationHistory | null }): WorkTimeSource => ({
  nowMs: START + 30 * MINUTE_MS,
  spans: [spanOf()],
  history,
  liveStartMs: new Map(),
  childrenOf: new Map(),
});

type DrawParams = {
  readonly segment: Partial<AgentsCardSegmentSpec>;
  readonly history?: DurationHistory | null;
};

const draw = ({ segment, history = null }: DrawParams): HTMLElement => {
  const spec: AgentsCardSegmentSpec = {
    key: 'seg',
    state: 'running',
    role: 'implementer',
    agentId: CHILD,
    estimateKey: KEY,
    ...segment,
  };
  const view = render(
    <WorkTimeContext.Provider value={sourceOf({ history })}>
      <AgentsCardStrip segments={[spec]} />
    </WorkTimeContext.Provider>,
  );
  const node = view.container.querySelector<HTMLElement>('[data-segment]');
  if (node === null) {
    throw new Error('The strip drew no segment.');
  }
  return node;
};

const baseOf = (node: HTMLElement): HTMLElement => {
  const base = node.querySelector<HTMLElement>('[data-segment-base]');
  if (base === null) {
    throw new Error('The segment drew no base.');
  }
  return base;
};

const stubReducedMotion = () => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('reduce'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
    onchange: null,
  }));
};

describe('the agents card strip', () => {
  it('gives every role its own hue, the role palette the rest of the app uses', () => {
    const roles: ReadonlyArray<AgentsCardSegmentSpec['role']> = [
      'implementer',
      'ci-fixer',
      'scout',
      'reviewer',
      'planner',
      'scribe',
      'tester',
      'debugger',
      'docs',
    ];
    const fills = roles.map((role) => {
      const node = draw({ segment: { state: 'done', role } });
      const fill = baseOf(node).className.match(/bg-agent-[a-z-]+/)?.[0] ?? null;
      expect(fill).toBe(agentKindPalette({ kind: role }).bg);
      cleanup();
      return fill;
    });

    expect(new Set(fills).size).toBe(roles.length);
  });

  it('fills a running agent to its elapsed share of the expected time, the rest translucent', () => {
    const node = draw({ segment: {}, history: HISTORY });

    expect(node.getAttribute('data-fill')).toBe('25');
    const solid = node.querySelector<HTMLElement>('[data-segment-solid]');
    expect(solid?.style.width).toBe('25%');
    expect(node.getAttribute('data-hue')).toBe('implementer');
    expect(baseOf(node).getAttribute('data-translucent')).toBe('true');
    expect(baseOf(node).getAttribute('data-pulse')).toBe('false');
  });

  it('pulses the whole segment translucent when there is no estimate', () => {
    const node = draw({ segment: {}, history: null });

    expect(node.getAttribute('data-fill')).toBe('0');
    expect(node.querySelector('[data-segment-solid]')).toBeNull();
    expect(baseOf(node).getAttribute('data-translucent')).toBe('true');
    expect(baseOf(node).getAttribute('data-pulse')).toBe('true');
  });

  it('keeps a queued agent thin and dim in its own hue', () => {
    const node = draw({ segment: { state: 'queued', role: 'tester' } });

    expect(node.getAttribute('data-thin')).toBe('true');
    expect(node.getAttribute('data-hue')).toBe('tester');
    expect(baseOf(node).getAttribute('data-translucent')).toBe('true');
  });

  it('draws a done agent full and solid', () => {
    const node = draw({ segment: { state: 'done' } });

    expect(node.getAttribute('data-fill')).toBe('100');
    expect(node.getAttribute('data-thin')).toBe('false');
    expect(baseOf(node).getAttribute('data-translucent')).toBe('false');
  });

  it('keeps trouble readable: needs you warning, failed danger, whatever the role', () => {
    const needs = draw({ segment: { state: 'needsYou', role: 'tester' } });
    expect(needs.getAttribute('data-tone')).toBe('warning');
    expect(baseOf(needs).getAttribute('data-translucent')).toBe('false');
    cleanup();
    const failed = draw({ segment: { state: 'failed', role: 'tester' } });
    expect(failed.getAttribute('data-tone')).toBe('danger');
    expect(baseOf(failed).getAttribute('data-translucent')).toBe('false');
  });

  it('draws no width transition under reduced motion', () => {
    const moving = draw({ segment: {}, history: HISTORY });
    expect(moving.querySelector('[data-segment-solid]')?.getAttribute('data-animated')).toBe(
      'true',
    );
    cleanup();
    stubReducedMotion();
    const still = draw({ segment: {}, history: HISTORY });
    expect(still.querySelector('[data-segment-solid]')?.getAttribute('data-animated')).toBe(
      'false',
    );
  });
});
