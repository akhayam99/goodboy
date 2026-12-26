import { useShallow } from 'zustand/react/shallow';
import type { OpenQuestion } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../index';
import type { WorkLead } from '../../slices/work/state';

type Params = {
  readonly leads: ReadonlyArray<WorkLead>;
};

export const useRunQuestions = ({ leads }: Params): ReadonlyArray<OpenQuestion> =>
  useAppStore(
    useShallow((state) =>
      [...new Set(leads.map((lead) => lead.sessionId))].flatMap(
        (sessionId) => state.sessionOpenQuestions?.[sessionId] ?? EMPTY_ARRAY,
      ),
    ),
  );
