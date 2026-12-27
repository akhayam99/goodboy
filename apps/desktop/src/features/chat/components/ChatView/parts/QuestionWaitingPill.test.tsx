// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { OpenQuestionId } from '@goodboy/types';
import { QuestionWaitingPill } from './QuestionWaitingPill';

afterEach(cleanup);

const QUESTION_ID = 'oq-1' as OpenQuestionId;

describe('QuestionWaitingPill', () => {
  it('says how many questions wait', () => {
    render(<QuestionWaitingPill count={1} questionId={QUESTION_ID} />);
    screen.getByRole('button', { name: '1 question waiting' });
    cleanup();
    render(<QuestionWaitingPill count={3} questionId={QUESTION_ID} />);
    screen.getByRole('button', { name: '3 questions waiting' });
  });

  it('brings the question into view and focuses its first answer', () => {
    render(
      <>
        <div data-oq-anchor="oq-1">
          <button type="button">Open agent</button>
          <button type="button" data-answer="1">
            Postgres
          </button>
        </div>
        <QuestionWaitingPill count={1} questionId={QUESTION_ID} />
      </>,
    );
    const anchor = document.querySelector<HTMLElement>('[data-oq-anchor="oq-1"]')!;
    const scrollIntoView = vi.fn();
    anchor.scrollIntoView = scrollIntoView;
    fireEvent.click(screen.getByRole('button', { name: '1 question waiting' }));
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Postgres' }));
  });

  it('focuses the Answer button when the question is a line with a link', () => {
    render(
      <>
        <div data-oq-anchor="oq-1" data-open-question-row="oq-1">
          <span>Use Postgres or SQLite?</span>
          <button type="button">Answer</button>
        </div>
        <QuestionWaitingPill count={1} questionId={QUESTION_ID} />
      </>,
    );
    const anchor = document.querySelector<HTMLElement>('[data-oq-anchor="oq-1"]')!;
    const scrollIntoView = vi.fn();
    anchor.scrollIntoView = scrollIntoView;
    fireEvent.click(screen.getByRole('button', { name: '1 question waiting' }));
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Answer' }));
  });
});
