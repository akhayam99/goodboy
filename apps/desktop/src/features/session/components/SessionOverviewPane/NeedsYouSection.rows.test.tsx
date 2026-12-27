// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type SessionId,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { actionCardsOf, type AutoActionTarget } from '../../central/next/actionCardsOf';
import type { ActionCardActions } from '../../central/next/useActionCardActions';
import type { NeedsYouOwner } from '../../timeline/needsYou';
import { IDLE_HOLD } from '../../testing/idleHold';
import { useOpenQuestions } from '../../../context/components/QuestionsTab/useOpenQuestions';
import { heldAnswerFor } from '../../../context/testing/heldAnswerFor';
import { NeedsYouSection } from './NeedsYouSection';
import { needsYouItemsOf } from './needsYouItemsOf';

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useOpenQuestions.setState({ drafts: {} });
});

afterEach(cleanup);

const targetOf = (kind: AutoActionTarget['kind']): AutoActionTarget => ({
  agentId: brandId<AgentId>({ value: `agent-${kind}` }),
  rootAgentId: brandId<AgentId>({ value: 'agent-lead' }),
  role: 'Planner',
  kind,
  noun: 'Planner',
  reason: 'The provider refused.',
  reasonCode: null,
  mountId: null,
  plan: null,
  canRetry: true,
});

const ownerOf = (kind: NeedsYouOwner['kind']): NeedsYouOwner => ({
  id: `owner-${kind}`,
  kind,
  text: `Owner ${kind} waits`,
  where: 'payments-api',
  at: null,
  item: null,
  question: null,
  questionIds: [],
  prNumber: null,
  owed: null,
  mountId: null,
});

const actionsFor: ActionCardActions['actionsFor'] = () => ({
  main: {
    label: 'Retry',
    run: () => undefined,
    isBusy: false,
    isDisabled: false,
    picker: null,
    ariaLabel: undefined,
    confirmRole: null,
    confirm: null,
  },
  second: {
    label: 'Open the Lead',
    run: () => undefined,
    isBusy: false,
    isDisabled: false,
    picker: null,
    ariaLabel: undefined,
    confirmRole: null,
    confirm: null,
  },
  failure: null,
  isBusy: false,
  agentKind: null,
  menu: null,
  foldedTarget: null,
});

const KINDS = [
  'neverStarted',
  'failed',
  'timedOut',
  'approve',
  'blocked',
] as const satisfies ReadonlyArray<AutoActionTarget['kind']>;

const OWNERS = ['question', 'agent', 'fixRun', 'rebase'] as const;

const show = () => {
  const cards = actionCardsOf({
    owners: OWNERS.map((kind) => ownerOf(kind)),
    suggestions: [],
    autoTargets: KINDS.map((kind) => targetOf(kind)),
  });
  render(
    <NeedsYouSection
      sessionId={SESSION_ID}
      slots={needsYouItemsOf({
        moves: cards,
        questions: [],
        permission: null,
        leadWaits: [],
        browserAsk: null,
      }).map((item) => ({ item, isGone: false }))}
      mode="free"
      noteById={new Map()}
      actionsFor={actionsFor}
      kickerById={new Map()}
      isMovePrimary
      hold={IDLE_HOLD}
    />,
  );
  return cards;
};

const QUESTIONS: ReadonlyArray<OpenQuestion> = ['oq-1', 'oq-2'].map((id): OpenQuestion => ({
  id: brandId<OpenQuestionId>({ value: id }),
  sessionId: SESSION_ID,
  text: `Which queue does ${id} use?`,
  suggestedAnswers: ['payments-api', 'notify-relay'],
  isBlocking: false,
  userAnswer: null,
  status: 'open',
  createdAt: brandId<IsoDateTime>({ value: '2026-10-30T09:00:00.000Z' }),
}));

type ShowQuestionsParams = {
  readonly hasMove: boolean;
};

const showQuestions = ({ hasMove }: ShowQuestionsParams) => {
  const cards = hasMove
    ? actionCardsOf({ owners: [], suggestions: [], autoTargets: [targetOf('failed')] })
    : [];
  render(
    <NeedsYouSection
      sessionId={SESSION_ID}
      slots={needsYouItemsOf({
        moves: cards,
        questions: QUESTIONS,
        permission: null,
        leadWaits: [],
        browserAsk: null,
      }).map((item) => ({ item, isGone: false }))}
      mode="free"
      noteById={new Map(QUESTIONS.map((question) => [question.id, 'Implementer asks, 14m ago']))}
      actionsFor={actionsFor}
      kickerById={new Map()}
      isMovePrimary
      hold={IDLE_HOLD}
    />,
  );
};

describe('NeedsYouSection, questions as the front of the section', () => {
  it('focuses the first answer from a cold Overview', () => {
    showQuestions({ hasMove: false });

    const first = document.querySelector('[data-needs-you-question="oq-1"] [data-answer="1"]');
    expect(first).not.toBeNull();
    expect(document.activeElement).toBe(first);
  });

  it('leaves focus where it is when something already holds it', () => {
    const holder = document.createElement('button');
    document.body.append(holder);
    holder.focus();

    showQuestions({ hasMove: false });

    expect(document.activeElement).toBe(holder);
    holder.remove();
  });

  it('leaves the front to a Move when one waits', () => {
    showQuestions({ hasMove: true });

    expect(document.activeElement).toBe(document.body);
  });
});

const cardsShown = (): ReadonlyArray<string | null> =>
  [...document.querySelectorAll('[data-plain-question]')].map((card) =>
    card.getAttribute('data-plain-question'),
  );

describe('NeedsYouSection with several questions', () => {
  it('opens one question and keeps the next one as a line that says who asks', () => {
    showQuestions({ hasMove: false });

    expect(cardsShown()).toEqual(['oq-1']);
    const folded = document.querySelector<HTMLElement>('[data-needs-you-question="oq-2"]');
    expect(folded?.textContent).toContain('Which queue does oq-2 use?');
    expect(folded?.textContent).toContain('Implementer asks, 14m ago');
  });

  it('opens the other question from its line and moves the focus into it', () => {
    showQuestions({ hasMove: false });

    fireEvent.click(screen.getByRole('button', { name: 'Answer: Which queue does oq-2 use?' }));

    expect(cardsShown()).toEqual(['oq-2']);
    expect(document.activeElement?.closest('[data-plain-question="oq-2"]')).not.toBeNull();
  });

  it('opens the question a search or a notification points at', () => {
    showQuestions({ hasMove: false });

    act(() => {
      store.setState({ questionFocusTarget: QUESTIONS[1]?.id ?? null });
    });

    expect(cardsShown()).toEqual(['oq-2']);
  });

  it('goes on to the next question while an answer is on its way, and comes back when it returns', () => {
    showQuestions({ hasMove: false });

    act(() => {
      store.setState({
        heldAnswers: QUESTIONS.slice(0, 1).map((question) =>
          heldAnswerFor({ question, answer: 'payments-api' }),
        ),
      });
    });
    expect(cardsShown()).toEqual(['oq-2']);
    const answered = document.querySelector<HTMLElement>('[data-needs-you-question="oq-1"]');
    expect(answered?.textContent).toContain('sends in a moment');

    act(() => store.setState({ heldAnswers: [] }));
    expect(cardsShown()).toEqual(['oq-1']);
  });
});

describe('NeedsYouSection', () => {
  it('is a section head like Next and Branches, with no mark and no side bar', () => {
    show();

    const section = screen.getByRole('region', { name: 'Needs you' });
    const head = screen.getByRole('heading', { level: 2, name: 'Needs you' });
    expect(section.firstElementChild?.contains(head)).toBe(true);
    expect(screen.queryByTestId('tone-bar')).toBeNull();
    expect(section.querySelector('[data-needs-you-rows]')).not.toBeNull();
  });

  it('draws one row per attention kind inside one block', () => {
    const cards = show();

    expect(cards).toHaveLength(KINDS.length + OWNERS.length);
    const block = document.querySelector('[data-needs-you-rows]');
    expect(block).not.toBeNull();
    expect(block?.querySelector('[data-move].bg-nested, [data-move].bg-subtle')).toBeNull();
    const rows = block?.querySelectorAll('[data-move]') ?? [];
    expect(rows).toHaveLength(cards.length);
    for (const card of cards) {
      expect(block?.querySelector(`[data-move="${card.id}"]`)).not.toBeNull();
    }
  });

  it('puts the reason first and who and where on one quiet line', () => {
    show();

    const row = document.querySelector<HTMLElement>('[data-move="auto:agent-failed:failed"]');
    if (row === null) {
      throw new Error('no row');
    }
    expect(within(row).getByText('The planner failed. The provider refused.').tagName).toBe('SPAN');
    expect(within(row).getByText('Lead').textContent).toBe('Lead');
    expect(within(row).queryByText('Lead needs you')).toBeNull();
  });

  it('keeps one filled verb and gives every other verb a quiet look', () => {
    show();

    const filled = document.querySelectorAll('[data-variant="primary"]');
    expect(filled).toHaveLength(1);
    expect(filled[0]?.closest('[data-move-primary]')).not.toBeNull();
    const quiet = document.querySelectorAll('[data-variant="quiet"]');
    expect(quiet.length).toBeGreaterThan(1);
  });
});
