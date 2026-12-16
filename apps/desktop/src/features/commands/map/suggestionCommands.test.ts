vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { registerShownMoves } from '../../suggestions/shownMoves/registerShownMoves';
import type { ShownMove } from '../../suggestions/shownMoves/shownMove';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';

const session = aSession({ goal: 'Retry webhooks without double credit' });
const other = aSession({ goal: 'Check webhook signatures' });

type MoveParams = {
  readonly id: string;
  readonly title: string;
};

const moveOf = ({ id, title }: MoveParams) => ({
  id,
  title,
  run: vi.fn(),
  blockedReason: null,
  notNow: vi.fn(),
  discuss: vi.fn(),
});

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;
let shown: Array<ShownMove>;
let unregister: () => void;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ sessions: [session, other], currentSessionId: session.id });
  shown = [];
  unregister = registerShownMoves({ sessionId: session.id, read: () => shown });
});

afterEach(() => {
  unregister();
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

const confirm = async (): Promise<void> => {
  await store
    .getState()
    .confirmStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });
};

describe('suggestion.run', () => {
  it('names the step on the card, runs nothing before the yes, then runs that step only', async () => {
    const fix = moveOf({ id: 'fix-checks', title: 'Fix the failing checks' });
    const rerun = moveOf({ id: 'rerun', title: 'Rerun the flaky check' });
    shown = [rerun, fix];

    const step = await runStep({
      step: { commandId: 'suggestion.run', args: { session: session.id, move: 'failing checks' } },
    });

    expect(step?.pending?.kind === 'confirm' ? step.pending.text : '').toBe(
      'Run the next step in Retry webhooks without double credit: Fix the failing checks',
    );
    expect(fix.run).not.toHaveBeenCalled();

    await confirm();

    expect(fix.run).toHaveBeenCalledTimes(1);
    expect(rerun.run).not.toHaveBeenCalled();
  });

  it('refuses the yes when the step on the card changed after the card was shown', async () => {
    const fix = moveOf({ id: 'fix-checks', title: 'Fix the failing checks' });
    shown = [fix];
    await runStep({ step: { commandId: 'suggestion.run', args: { session: session.id } } });

    shown = [moveOf({ id: 'push', title: 'Push the branch' })];
    await confirm();

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
    expect(fix.run).not.toHaveBeenCalled();
  });

  it('says to open the session when its next step is not on screen', async () => {
    const step = await runStep({
      step: { commandId: 'suggestion.run', args: { session: other.id } },
    });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe('Open the session to see its next step.');
  });

  it('refuses a step that needs a choice on its card', async () => {
    shown = [
      {
        ...moveOf({ id: 'rebase', title: 'Rebase two projects' }),
        run: null,
        blockedReason: 'Pick it on the card.',
      },
    ];

    const step = await runStep({
      step: { commandId: 'suggestion.run', args: { session: session.id } },
    });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe('Pick it on the card.');
  });
});

describe('suggestion.notNow and suggestion.talkWithAuto', () => {
  it('puts the front step aside at once, through the same not now the card uses', async () => {
    const fix = moveOf({ id: 'fix-checks', title: 'Fix the failing checks' });
    shown = [fix];

    const step = await runStep({
      step: { commandId: 'suggestion.notNow', args: { session: session.id } },
    });

    expect(step?.status).toBe('done');
    expect(fix.notNow).toHaveBeenCalledTimes(1);
    expect(fix.run).not.toHaveBeenCalled();
  });

  it('opens the talk with the Lead for the named step without starting anything', async () => {
    const fix = moveOf({ id: 'fix-checks', title: 'Fix the failing checks' });
    shown = [fix];

    const step = await runStep({
      step: { commandId: 'suggestion.talkWithAuto', args: { session: session.id } },
    });

    expect(step?.status).toBe('done');
    expect(fix.discuss).toHaveBeenCalledTimes(1);
    expect(fix.run).not.toHaveBeenCalled();
  });
});
