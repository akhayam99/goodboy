// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState, type ComponentProps } from 'react';
import type { OpenQuestion, ProviderId } from '@goodboy/types';
import { QUESTION_DELEGATE_COPY, type DelegateRowState } from '../../../questionDelegate';
import type { QuestionDelegateControls } from '../../../hooks/useQuestionDelegateControls';
import { PERSON_ANSWERS, type QuestionDraft } from '../useOpenQuestions';
import { dictateInto } from '../../../../voice/testing/dictateInto';
import { QuestionCard } from '.';

afterEach(cleanup);

const QUESTION = {
  id: 'q1',
  text: 'Which queue should webhook retries run on?\nThe rest of the plan follows from this. See `src/jobs/queue.ts`.',
  suggestedAnswers: ['Shared jobs queue', 'Dedicated retry queue', 'Retry in process'],
  recommendedAnswer: 'Dedicated retry queue',
  selectMode: 'one',
  createdAt: new Date().toISOString(),
  isBlocking: true,
  status: 'open',
  userAnswer: null,
} as unknown as OpenQuestion;

const delegateWith = (state: DelegateRowState): QuestionDelegateControls => ({
  delegateState: state,
  delegateHints: '',
  delegateRouting: { provider: 'anthropic', model: 'sonnet-5', effort: 'medium' },
  connectedProviders: ['anthropic'] as ReadonlyArray<ProviderId>,
  onChooseDelegate: vi.fn(),
  onCancelDelegate: vi.fn(),
  onDelegateHints: vi.fn(),
  onDelegateRouting: vi.fn(),
  onOpenDelegate: null,
  onTakeBackDelegate: vi.fn(),
});

const draftWith = (patch: Partial<QuestionDraft>): QuestionDraft => ({
  selectedSuggestions: [],
  customAnswer: '',
  showCustomField: false,
  answerIntent: PERSON_ANSWERS,
  ...patch,
});

type CardProps = ComponentProps<typeof QuestionCard>;

const renderCard = (patch: Partial<CardProps> = {}) => {
  const props: CardProps = {
    question: QUESTION,
    variant: 'full',
    state: 'open',
    askerName: 'Retry planner',
    age: '4m ago',
    draft: undefined,
    pager: null,
    delegate: delegateWith('available'),
    onToggleSuggestion: vi.fn(),
    onToggleCustomField: vi.fn(),
    onSetCustomAnswer: vi.fn(),
    onAnswer: vi.fn(),
    onSkip: vi.fn(),
    onUndo: null,
    onDismiss: vi.fn(),
    ...patch,
  };
  render(<QuestionCard {...props} />);
  return props;
};

describe('QuestionCard', () => {
  it('shows the age, the blocking tag, the question as a title and its context, and names no asker', () => {
    renderCard();
    expect(screen.queryByText('Retry planner')).toBeNull();
    screen.getByText('4m ago');
    screen.getByText('Blocking');
    screen.getByRole('heading', { name: 'Which queue should webhook retries run on?' });
    screen.getByText('src/jobs/queue.ts', { selector: 'span' });
  });

  it('lists the options as numbered tiles with the recommended one tagged', () => {
    renderCard();
    expect(screen.getAllByRole('radio').map((tile) => tile.getAttribute('aria-label'))).toEqual([
      'Dedicated retry queue',
      'Shared jobs queue',
      'Retry in process',
      'Something else',
    ]);
    screen.getByText('Recommended');
  });

  it('picks an option by click and by its number key', () => {
    const props = renderCard();
    fireEvent.click(screen.getByRole('radio', { name: 'Shared jobs queue' }));
    fireEvent.keyDown(screen.getByRole('article'), { key: '3' });
    expect(props.onToggleSuggestion).toHaveBeenNthCalledWith(1, 'Shared jobs queue');
    expect(props.onToggleSuggestion).toHaveBeenNthCalledWith(2, 'Retry in process');
  });

  it('opens the written answer with the key after the last option', () => {
    const props = renderCard();
    fireEvent.keyDown(screen.getByRole('article'), { key: '4' });
    expect(props.onToggleCustomField).toHaveBeenCalledOnce();
  });

  it('numbers the rows 1 to 4 and keeps the keys on the compact card', () => {
    const props = renderCard({ variant: 'compact' });
    const keys = Array.from(
      screen
        .getByRole('radiogroup')
        .querySelectorAll('[role="radiogroup"] > div > span[aria-hidden]'),
    ).map((key) => key.textContent);
    expect(keys).toEqual(['1', '2', '3', '4']);
    fireEvent.keyDown(screen.getByRole('article'), { key: '2' });
    fireEvent.keyDown(screen.getByRole('article'), { key: '4' });
    expect(props.onToggleSuggestion).toHaveBeenCalledWith('Shared jobs queue');
    expect(props.onToggleCustomField).toHaveBeenCalledOnce();
  });

  it('puts the blocking tag above the title of the compact card', () => {
    renderCard({ variant: 'compact' });
    const title = screen.getByRole('heading', {
      name: 'Which queue should webhook retries run on?',
    });
    expect(title.textContent).toBe('Which queue should webhook retries run on?');
    expect(screen.getByText('Blocking').compareDocumentPosition(title)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('puts the delegate link and the actions on one footer row of the compact card', () => {
    renderCard({ variant: 'compact' });
    const footer = document.querySelector('[data-slot="form-actions"]');
    expect(footer?.contains(screen.getByTestId('delegate-answer-row'))).toBe(true);
    expect(footer?.contains(screen.getByRole('button', { name: 'Answer' }))).toBe(true);
  });

  it('keeps Answer off until something is picked', () => {
    renderCard();
    expect(screen.getByRole('button', { name: 'Answer' }).hasAttribute('disabled')).toBe(true);
  });

  it('answers with Enter once an option is picked', () => {
    const props = renderCard({ draft: draftWith({ selectedSuggestions: ['Shared jobs queue'] }) });
    fireEvent.keyDown(screen.getByRole('article'), { key: 'Enter' });
    expect(props.onAnswer).toHaveBeenCalledOnce();
  });

  it('ignores a held Enter and answers once on a fresh press', () => {
    const props = renderCard({ draft: draftWith({ selectedSuggestions: ['Shared jobs queue'] }) });
    const article = screen.getByRole('article');
    fireEvent.keyDown(article, { key: 'Enter', repeat: true });
    fireEvent.keyDown(article, { key: 'Enter', repeat: true });
    expect(props.onAnswer).not.toHaveBeenCalled();
    fireEvent.keyDown(article, { key: 'Enter' });
    expect(props.onAnswer).toHaveBeenCalledOnce();
  });

  it('skips to the next question', () => {
    const props = renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(props.onSkip).toHaveBeenCalledOnce();
  });

  it('offers a text field for a question with no options, and Enter answers', () => {
    const props = renderCard({
      question: {
        ...QUESTION,
        text: 'How long may a webhook keep retrying?',
        suggestedAnswers: [],
      },
      draft: draftWith({ customAnswer: 'Two days', showCustomField: true }),
    });
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Your answer' }), { key: 'Enter' });
    expect(props.onAnswer).toHaveBeenCalledOnce();
  });

  it('shows a staged answer with Undo instead of the actions', () => {
    const onUndo = vi.fn();
    renderCard({
      state: 'staged',
      draft: draftWith({ selectedSuggestions: ['Shared jobs queue'] }),
      onUndo,
    });
    screen.getByText('Answered · sends with the rest');
    expect(screen.queryByRole('button', { name: 'Answer' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onUndo).toHaveBeenCalledOnce();
  });

  it('turns Answer into Send to agent once an agent decides', () => {
    renderCard({ delegate: delegateWith('chosen') });
    expect(screen.getByRole('button', { name: 'Send to agent' }).hasAttribute('disabled')).toBe(
      false,
    );
    screen.getByText(QUESTION_DELEGATE_COPY.chosen);
  });

  it('shows the waiting row while a delegated agent answers', () => {
    renderCard({ delegate: delegateWith('running') });
    screen.getByText(QUESTION_DELEGATE_COPY.running);
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('pages between the questions of the same agent', () => {
    const onNext = vi.fn();
    renderCard({
      pager: {
        index: 0,
        doneFlags: [false, false, true],
        onPrevious: vi.fn(),
        onNext,
        onJumpToOpen: null,
      },
    });
    screen.getByText('1 of 3');
    fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
    expect(onNext).toHaveBeenCalledOnce();
  });

  it('lets a question that does not block be dismissed', () => {
    const props = renderCard({ question: { ...QUESTION, isBlocking: false } });
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Dismiss question' }));
    expect(props.onDismiss).toHaveBeenCalledOnce();
  });

  it('keeps Let an agent decide on the card when a blocking question has no other menu entry', () => {
    const props = renderCard();
    expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: QUESTION_DELEGATE_COPY.offer }));
    expect(props.delegate.onChooseDelegate).toHaveBeenCalledOnce();
  });

  it('shows the answer that was sent', () => {
    renderCard({
      state: 'answered',
      question: { ...QUESTION, status: 'answered', userAnswer: 'Dedicated retry queue' },
    });
    screen.getByText('Dedicated retry queue');
    screen.getByText('Answered · sent to Retry planner');
  });

  it('sends a dictated answer with its last words, like the other boxes', () => {
    const answered = vi.fn<(text: string) => void>();
    const Asked = () => {
      const [text, setText] = useState('');
      return (
        <QuestionCard
          question={{ ...QUESTION, suggestedAnswers: [], recommendedAnswer: '' }}
          variant="compact"
          state="open"
          askerName="Retry planner"
          age="4m ago"
          draft={draftWith({ customAnswer: text, showCustomField: true })}
          pager={null}
          delegate={delegateWith('available')}
          onToggleSuggestion={vi.fn()}
          onToggleCustomField={vi.fn()}
          onSetCustomAnswer={setText}
          onAnswer={() => answered(text)}
          onSkip={null}
          onUndo={null}
          onDismiss={null}
        />
      );
    };
    render(<Asked />);
    const box = screen.getByRole('textbox', { name: 'Your answer' });
    const said = dictateInto({ element: box });
    said.hear({ words: 'The shared' });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(answered).not.toHaveBeenCalled();
    said.hear({ words: 'The shared jobs queue', isFinal: true });
    expect(answered.mock.calls).toEqual([['The shared jobs queue']]);
  });
});
