import type { OpenQuestion, SessionId } from '@goodboy/types';
import { answerDraft } from '../../../../features/context/answerDraft';
import { closeSavesSaid } from '../../browser-lend/closeSavesSaid';
import { agentPlace, sessionPlace } from '../../navigation/place';
import { currentWindowLabel } from '../../../../features/workspace/window';
import type { SliceDeps } from '../../../slice-types';
import type { HeldAnswer } from './heldAnswer';
import { HOLD_MS, holdTimers } from './holdTimers';
import { undoIdOf } from './undoIdOf';
import { writtenAnswers } from './writtenAnswers';

export type HoldAnswerParams = {
  readonly sessionId: SessionId;
  readonly question: OpenQuestion;
  readonly answer?: string;
};

const SHOWN_LETTERS = 60;

const TOO_LATE = 'The agent already has it.';

export const holdAnswer = ({ set, get }: SliceDeps) => {
  return ({ sessionId, question, answer: chosen }: HoldAnswerParams): boolean => {
    const questionId = question.id;
    const draft = answerDraft.of({ questionId });
    const answer = chosen ?? draft.answer;
    const ownText = chosen === undefined ? draft.ownText : '';
    const { heldAnswers } = get();
    if (answer === '' || heldAnswers.some((entry) => entry.questionId === questionId)) {
      return false;
    }
    void closeSavesSaid({ get, sessionId });
    for (const earlier of get().heldAnswers) {
      void get().sendHeldAnswer({ questionId: earlier.questionId });
    }
    const entry: HeldAnswer = {
      questionId,
      sessionId,
      askerId: question.createdByAgentId ?? null,
      questionText: question.text,
      answer,
      ownText,
      ticks: question.selectMode === 'many' ? draft.picks : [],
      heldAtMs: Date.now(),
      phase: 'held',
    };
    writtenAnswers.write({ entry, windowLabel: currentWindowLabel() });
    set((state) => {
      const { [questionId]: _, ...failedAnswers } = state.failedAnswers;
      return { heldAnswers: [...state.heldAnswers, entry], failedAnswers, undoneAnswer: null };
    });
    holdTimers.start({ questionId, run: () => void get().sendHeldAnswer({ questionId }) });
    const shown = answer.replace(/\s+/g, ' ');
    get().undoable({
      id: undoIdOf({ entry }),
      message: `Answered: ${shown.length > SHOWN_LETTERS ? `${shown.slice(0, SHOWN_LETTERS).trimEnd()}...` : shown}`,
      durationMs: HOLD_MS,
      conflictMessage: TOO_LATE,
      conflictAction: {
        label: 'Write to the agent',
        onClick: () =>
          get().navigate({
            to:
              entry.askerId === null
                ? sessionPlace({ sessionId })
                : agentPlace({ sessionId, agentId: entry.askerId }),
          }),
      },
      undo: () => get().undoHeldAnswer({ entry }),
    });
    return true;
  };
};
