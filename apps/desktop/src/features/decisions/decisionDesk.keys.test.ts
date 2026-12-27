import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../store/storyHarness';
import type { AnyVoiceCommand } from '../commands/voiceCommand';
import { createDecisionDesk, type DecisionDesk } from './decisionDesk';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

const answer = vi.fn();
const mark = vi.fn();

const deskWithALead = () => {
  const element = document.createElement('div');
  document.body.append(element);
  const desk = createDecisionDesk();
  desk.place({
    view: { id: 'lead', short: 'plan', element },
    read: () => ({
      choiceCount: 3,
      isKeyAllowed: true,
      canAnswer: true,
      mark,
      clear: vi.fn(),
      answer,
    }),
  });
  desk.setInView({ isInView: true });
  const shownAt = performance.now();
  vi.spyOn(performance, 'now').mockReturnValue(shownAt + 900);
  return desk;
};

const letFidoAsk = async (): Promise<void> => {
  await store.getState().startPlan({
    utterance: 'open the session',
    source: 'voice',
    steps: [{ commandId: 'session.open', args: { session: 'that session' } }],
    ports: {
      ...voiceTestKit({ store, extra: commandMap }).ports,
      resolveArgs: async () => ({
        kind: 'clarify',
        argName: 'session',
        question: 'Which session?',
        candidates: [
          { label: 'Correct the rounding', value: 'one', detail: null },
          { label: 'Keep the audit log', value: 'two', detail: null },
        ],
      }),
    },
  });
};

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('../commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  answer.mockClear();
  mark.mockClear();
});

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

type PlaceParams = {
  readonly desk: DecisionDesk;
  readonly id: string;
  readonly marked: (params: { readonly index: number }) => void;
};

const placeQuestion = ({ desk, id, marked }: PlaceParams): (() => void) => {
  const element = document.createElement('div');
  document.body.append(element);
  return desk.place({
    view: { id, short: id, element },
    read: () => ({
      choiceCount: 2,
      isKeyAllowed: true,
      canAnswer: true,
      mark: marked,
      clear: vi.fn(),
      answer: vi.fn(),
    }),
  });
};

describe('two questions on one desk', () => {
  const first = vi.fn();
  const second = vi.fn();

  beforeEach(() => {
    first.mockClear();
    second.mockClear();
  });

  const twoQuestions = () => {
    const desk = createDecisionDesk();
    const takeFirst = placeQuestion({ desk, id: 'first', marked: first });
    placeQuestion({ desk, id: 'second', marked: second });
    return { desk, takeFirst };
  };

  const later = (): void => {
    const now = performance.now();
    vi.spyOn(performance, 'now').mockReturnValue(now + 900);
  };

  it('a key pressed on one goes to that one, and a key pressed on none to the first', () => {
    const { desk } = twoQuestions();
    desk.setInView({ id: 'first', isInView: true });
    desk.setInView({ id: 'second', isInView: true });
    later();

    expect(desk.press({ id: 'second', key: '2', hasModifier: false })).toBe(true);
    expect(second).toHaveBeenCalledWith({ index: 1 });
    expect(first).not.toHaveBeenCalled();

    expect(desk.press({ key: '1', hasModifier: false })).toBe(true);
    expect(first).toHaveBeenCalledWith({ index: 0 });
  });

  it('each one hears once it is in view itself, whatever the other does', () => {
    const { desk } = twoQuestions();
    desk.setInView({ id: 'first', isInView: false });
    desk.setInView({ id: 'second', isInView: true });
    later();

    expect(desk.press({ id: 'first', key: '2', hasModifier: false })).toBe(false);
    expect(desk.press({ id: 'second', key: '2', hasModifier: false })).toBe(true);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('a key for one that is gone goes to nobody, and the next one waits before it hears', () => {
    const { desk, takeFirst } = twoQuestions();
    desk.setInView({ id: 'first', isInView: true });
    desk.setInView({ id: 'second', isInView: true });
    later();
    takeFirst();
    desk.setInView({ id: 'second', isInView: true });

    expect(desk.press({ id: 'first', key: '2', hasModifier: false })).toBe(false);
    expect(desk.press({ key: '2', hasModifier: false })).toBe(false);
    expect(second).not.toHaveBeenCalled();
  });
});

describe('a request of a Lead on any page', () => {
  it('takes Enter and the numbers when it is the one that asks', () => {
    const desk = deskWithALead();
    expect(desk.press({ key: '2', hasModifier: false, isOnCard: true })).toBe(true);
    expect(desk.press({ key: 'Enter', hasModifier: false })).toBe(true);
    expect(mark).toHaveBeenCalledWith({ index: 1 });
    expect(answer).toHaveBeenCalledTimes(1);
  });

  it('never takes what is meant for Fido', async () => {
    const desk = deskWithALead();
    await letFidoAsk();
    expect(store.getState().voicePlan?.steps[0]?.pending?.kind).toBe('clarify');
    expect(desk.press({ key: '2', hasModifier: false, isOnCard: true })).toBe(false);
    expect(desk.press({ key: 'Enter', hasModifier: false, isOnCard: true })).toBe(false);
    expect(mark).not.toHaveBeenCalled();
    expect(answer).not.toHaveBeenCalled();
  });

  it('never takes a key pressed over an open overlay', () => {
    const desk = deskWithALead();
    document.body.insertAdjacentHTML('beforeend', '<div role="dialog"></div>');
    expect(desk.press({ key: 'Enter', hasModifier: false })).toBe(false);
    expect(answer).not.toHaveBeenCalled();
  });
});
