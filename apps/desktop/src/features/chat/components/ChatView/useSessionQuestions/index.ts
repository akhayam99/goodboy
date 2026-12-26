import { useEffect } from 'react';
import type { OpenQuestion, SessionId } from '@goodboy/types';
import {
  useAppStore,
  useSessionAnsweredQuestions,
  useSessionOpenQuestions,
} from '../../../../../store';

type Params = {
  readonly sessionId: SessionId;
};

type Result = Readonly<{
  openQuestions: ReadonlyArray<OpenQuestion>;
  answeredQuestions: ReadonlyArray<OpenQuestion>;
}>;

export const useSessionQuestions = ({ sessionId }: Params): Result => {
  const openQuestions = useSessionOpenQuestions(sessionId);
  const answeredQuestions = useSessionAnsweredQuestions(sessionId);
  const loadOpen = useAppStore((state) => state.loadSessionOpenQuestions);
  const loadAnswered = useAppStore((state) => state.loadSessionAnsweredQuestions);

  useEffect(() => {
    void loadOpen(sessionId);
  }, [sessionId, loadOpen]);

  useEffect(() => {
    void loadAnswered(sessionId);
  }, [sessionId, loadAnswered]);

  return { openQuestions, answeredQuestions };
};
