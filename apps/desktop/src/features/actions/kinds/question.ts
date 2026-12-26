import { PanelRight } from '@goodboy/ui/icons';
import type { Agent, OpenQuestionId, SessionId } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { NAMES } from '../../../shared/utils/names';
import { openAsker } from '../../session/openAsker';
import { openQuestion } from '../../session/openQuestion';
import type { ObjectKindDefinition, QuestionActionTarget } from '../types';

export type QuestionFacts = {
  readonly sessionId: SessionId;
  readonly questionId: OpenQuestionId;
  readonly asker: Agent | null;
};

export const QUESTION_KIND: ObjectKindDefinition<QuestionActionTarget, QuestionFacts> = {
  noun: 'question',
  facts: ({ state, target }) => ({
    sessionId: target.sessionId,
    questionId: target.questionId,
    asker:
      target.askerId === null
        ? null
        : ((state.sessionPhaseRuns[target.sessionId] ?? []).find(
            (agent) => agent.id === target.askerId && agent.deletedAt == null,
          ) ?? null),
  }),
  actions: [
    {
      id: 'question.open',
      label: 'Open question',
      icon: PanelRight,
      group: 'open',
      placement: 'palette',
      when: () => true,
      run: ({ facts, env }) =>
        openQuestion({
          state: env.getState(),
          sessionId: facts.sessionId,
          questionId: facts.questionId,
        }),
    },
    {
      id: 'question.openAsker',
      label: NAMES.openAgent,
      icon: CONCEPT_ICONS.agents,
      group: 'open',
      when: ({ facts }) => facts.asker !== null,
      run: ({ facts, env }) => {
        if (facts.asker === null) {
          return;
        }
        openAsker({
          state: env.getState(),
          sessionId: facts.sessionId,
          asker: facts.asker,
          questionId: facts.questionId,
        });
      },
    },
  ],
};
