// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { sceneInvoke } from '../../../../../test/sceneInvoke';
import { AUTO_PLAN_APPROVE_LABEL } from '../../../../../features/auto/plan/autoPlanApproveLabel';
import { STORY_COMMENT, STORY_PLAN } from '../../scenes/story/storyContent';
import {
  STORY_PLAN_ID,
  STORY_ROOT_ID,
  STORY_SESSION_ID,
  seedStoryWorld,
} from '../../scenes/story/storyWorld';
import { applyStoryAnswer } from '../director/applyStoryAnswer';
import { APPROVAL_PREFIX } from '../director/approvalPrefix';
import { createHintEngine } from '../director/createHintEngine';
import type { DemoHintReport } from '../director/demoProtocol';
import { installStoryPlan } from '../director/installStoryPlan';
import { GUIDE_HINTS } from './guideHints';

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
  document.body.innerHTML = '';
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'Date', 'requestAnimationFrame', 'cancelAnimationFrame'],
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(100, 200, 40, 24),
  );
  seedStoryWorld({ stage: 'asking' });
  applyStoryAnswer();
  installStoryPlan({ store });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const PLAN_ROW = '<button type="button" data-testid="plan-row-open">Plan</button>';
const OTHER = '<button type="button" id="other">Other</button>';

type MoveParams = {
  readonly verb: string;
};

const moveOf = ({ verb }: MoveParams): string => `
  <div data-needs-you-rows>
    <div data-move="move-1">
      <button type="button" data-move-verb="">${verb}</button>
    </div>
  </div>
`;
const SEND = '<button type="button" data-testid="plan-bar-send">Send to planner</button>';
const APPROVE = `
  <div data-testid="auto-plan-toolbar">
    <button type="button" data-variant="primary">${AUTO_PLAN_APPROVE_LABEL}</button>
  </div>
`;

type RunParams = {
  readonly settledIds: ReadonlyArray<string>;
  readonly isGuarding?: boolean;
};

const run = ({ settledIds, isGuarding = true }: RunParams) => {
  const reports: DemoHintReport[] = [];
  const engine = createHintEngine({
    store,
    view: window,
    generation: () => 0,
    hintsOf: ({ chapterId }) => (chapterId === 'guide' ? GUIDE_HINTS : []),
    onReport: ({ report }) => reports.push(report),
  });
  engine.setTrack({ chapterId: 'guide', settledIds, isGuarding });
  const lit = (): string | null => {
    const last = reports.filter((report) => report.type === 'anchor').at(-1);
    return last?.hintId ?? null;
  };
  const tried = (): ReadonlyArray<string> =>
    reports.flatMap((report) => (report.type === 'tried' ? [report.hintId] : []));
  const blocked = (): ReadonlyArray<string> =>
    reports.flatMap((report) => (report.type === 'blocked' ? [report.hintId] : []));
  return { engine, lit, tried, blocked };
};

const settle = (): void => {
  vi.advanceTimersByTime(300);
};

type ClickParams = {
  readonly selector: string;
};

const visitorClick = ({ selector }: ClickParams): boolean => {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'isTrusted', { value: true });
  document.querySelector(selector)?.dispatchEvent(event);
  return event.defaultPrevented;
};

const planOf = () => (store.getState().sessionPlans[STORY_SESSION_ID] ?? [])[0];

const sendDraft = async (): Promise<void> => {
  const plan = planOf();
  if (plan === undefined) {
    throw new Error('no plan');
  }
  await store.getState().sendArtifactComments({ sessionId: STORY_SESSION_ID, plan });
  vi.advanceTimersByTime(8000);
};

describe('the comment that waits on the plan', () => {
  it('is written when the plan lands, on the test paragraph', () => {
    const drafts = (store.getState().artifactComments[STORY_SESSION_ID] ?? []).filter(
      (comment) => comment.status === 'draft',
    );
    expect(drafts).toHaveLength(1);
    expect(drafts[0]).toMatchObject({
      artifactId: STORY_PLAN_ID,
      body: STORY_COMMENT,
      anchor: { kind: 'block', text: STORY_PLAN.replayParagraph },
    });
  });
});

describe('opening the plan from Needs you', () => {
  it('lights Review plan in Needs you and lets only that control through', () => {
    document.body.innerHTML = moveOf({ verb: 'Review plan' }) + OTHER;
    const { engine, lit, blocked } = run({ settledIds: [] });
    settle();
    expect(lit()).toBe('plan-open');
    expect(visitorClick({ selector: '[data-move-verb]' })).toBe(false);
    expect(visitorClick({ selector: '#other' })).toBe(true);
    expect(blocked()).toEqual(['plan-open']);
    engine.dispose();
  });

  it('stays dark while Needs you holds another move', () => {
    document.body.innerHTML = moveOf({ verb: 'Open the Lead' });
    const { engine, lit } = run({ settledIds: [] });
    settle();
    expect(lit()).toBeNull();
    engine.dispose();
  });

  it('does not light the plan title on the run page before the plan is open', () => {
    document.body.innerHTML = PLAN_ROW;
    const { engine, lit } = run({ settledIds: [] });
    settle();
    expect(lit()).toBeNull();
    engine.dispose();
  });

  it('does not credit the step because the comment already waits', () => {
    document.body.innerHTML = moveOf({ verb: 'Review plan' });
    const { engine, tried } = run({ settledIds: [] });
    settle();
    expect(tried()).toEqual([]);
    engine.dispose();
  });

  it('asks for Review plan in the words of the app', () => {
    const open = GUIDE_HINTS.find((hint) => hint.id === 'plan-open');
    expect(open?.instruction).toBe(
      'Press **Review plan** in **Needs you** to read what it will change.',
    );
  });
});

describe('closing the plan drawer in the middle of the steer moment', () => {
  it('points back at the plan row while the comment waits to be sent', () => {
    document.body.innerHTML = PLAN_ROW + OTHER;
    const { engine, lit, blocked } = run({ settledIds: ['plan-open'] });
    settle();
    expect(lit()).toBe('plan-send');
    expect(visitorClick({ selector: '[data-testid="plan-row-open"]' })).toBe(false);
    expect(visitorClick({ selector: '#other' })).toBe(true);
    expect(blocked()).toEqual(['plan-send']);
    engine.dispose();
  });

  it('points at Review plan in Needs you when the visitor went up to the Overview', () => {
    document.body.innerHTML = moveOf({ verb: 'Review plan' }) + OTHER;
    const { engine, lit, blocked } = run({ settledIds: ['plan-open'] });
    settle();
    expect(lit()).toBe('plan-send');
    expect(visitorClick({ selector: '[data-move-verb]' })).toBe(false);
    expect(visitorClick({ selector: '#other' })).toBe(true);
    expect(blocked()).toEqual(['plan-send']);
    engine.dispose();
  });

  it('points back at the plan row while the revised plan waits for approval', async () => {
    document.body.innerHTML = PLAN_ROW;
    await sendDraft();
    const { engine, lit } = run({ settledIds: ['plan-open', 'plan-send'] });
    settle();
    expect(lit()).toBe('plan-approve');
    expect(visitorClick({ selector: '[data-testid="plan-row-open"]' })).toBe(false);
    engine.dispose();
  });

  it('does not send the visitor back to the plan row once the plan is approved', async () => {
    document.body.innerHTML = PLAN_ROW;
    await sendDraft();
    await store.getState().sendTurn({
      sessionId: STORY_SESSION_ID,
      agentId: STORY_ROOT_ID,
      content: `${APPROVAL_PREFIX}2.`,
    });
    const { engine, lit } = run({ settledIds: ['plan-open', 'plan-send'] });
    settle();
    expect(lit()).toBeNull();
    engine.dispose();
  });

  it('does not offer the plan row for sending while the comment is already on its way', async () => {
    document.body.innerHTML = PLAN_ROW;
    const plan = planOf();
    if (plan === undefined) {
      throw new Error('no plan');
    }
    await store.getState().sendArtifactComments({ sessionId: STORY_SESSION_ID, plan });
    const { engine, lit } = run({ settledIds: ['plan-open'] });
    settle();
    expect(lit()).toBeNull();
    engine.dispose();
  });

  it('names the way back on every step that can lose the drawer', () => {
    const recovering = GUIDE_HINTS.filter((hint) => hint.recovery !== undefined).map(
      (hint) => hint.id,
    );
    expect(recovering).toEqual(['plan-send', 'plan-approve']);
    for (const hint of GUIDE_HINTS.filter((entry) => entry.recovery !== undefined)) {
      expect(hint.recovery?.copy).toBe('Reopen the plan');
    }
  });
});

describe('steer steps whose control is gone once they are passed', () => {
  it('credits every step the visitor already passed with the hints hidden', async () => {
    document.body.innerHTML = PLAN_ROW;
    await sendDraft();
    const { engine, tried } = run({ settledIds: [], isGuarding: false });
    settle();
    expect(tried()).toEqual(['plan-open', 'plan-send']);
    engine.dispose();
  });

  it('credits the plan step on the drawer', () => {
    document.body.innerHTML = PLAN_ROW;
    const { engine, tried } = run({ settledIds: [] });
    settle();
    expect(tried()).toEqual([]);
    store.setState({
      drawer: {
        kind: 'artifact-document',
        sessionId: STORY_SESSION_ID,
        payload: { artifactId: STORY_PLAN_ID, revision: null },
      },
    });
    settle();
    expect(tried()).toEqual(['plan-open']);
    engine.dispose();
  });

  it('lights send, then approve, on their own controls', async () => {
    document.body.innerHTML = PLAN_ROW + SEND;
    const { engine, lit } = run({ settledIds: ['plan-open'] });
    settle();
    expect(lit()).toBe('plan-send');
    await sendDraft();
    document.body.insertAdjacentHTML('beforeend', APPROVE);
    settle();
    expect(lit()).toBe('plan-approve');
    engine.dispose();
  });
});

describe('the step copy', () => {
  it('holds three presses', () => {
    expect(GUIDE_HINTS.map((hint) => hint.id)).toEqual(['plan-open', 'plan-send', 'plan-approve']);
  });

  it('names the approve button the way the plan drawer does', () => {
    const approve = GUIDE_HINTS.find((hint) => hint.id === 'plan-approve');
    expect(approve?.instruction).toContain(`**${AUTO_PLAN_APPROVE_LABEL}**`);
  });
});
