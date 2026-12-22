import { brandId, type IsoDateTime, type ProviderRunId } from '@goodboy/types';
import { leadViewsOf } from '../leadViewsOf';
import type { WorldBuilder, WorldParams } from './caseWorld';
import { questionOf } from './questionOf';
import { reviewGithubOf } from './reviewGithubOf';
import { worldOf } from './worldOf';

const RUN = brandId<ProviderRunId>({ value: 'run-blocked' });
const AT = brandId<IsoDateTime>({ value: '2026-12-15T10:05:00.000Z' });

const finishedLeadOf = ({ fx }: Pick<WorldParams, 'fx'>) => ({
  [fx.s1.id]:
    leadViewsOf({ fx })[fx.s1.id]?.map((view) => ({
      ...view,
      tree: { ...view.tree, phase: 'finished' as const },
    })) ?? [],
});

export const findWorld: WorldBuilder = ({ fx, evalCase }) => {
  switch (evalCase.id) {
    case 'loop-07':
      return worldOf({
        state: { agentTurnState: { [fx.a2.id]: { kind: 'blocked', runId: RUN, blockedAt: AT } } },
      });
    case 'loop-05':
      return worldOf({ state: { autoTreeViews: finishedLeadOf({ fx }) } });
    case 'loop-06':
      return worldOf({
        state: {
          autoTreeViews: leadViewsOf({ fx }),
          sessionGithub: { [fx.s2.id]: reviewGithubOf({ pr: { checks: 'failure' } }) },
        },
      });
    case 'loop-08':
      return worldOf({
        state: {
          sessionGithub: { [fx.s2.id]: reviewGithubOf({ pr: { checks: 'failure' } }) },
        },
      });
    case 'loop-13':
      return worldOf({
        state: {
          agentTurnState: {},
          sessionOpenQuestions: {
            [fx.s2.id]: [questionOf({ sessionId: fx.s2.id, agentId: fx.a2.id })],
          },
        },
      });
    default:
      return null;
  }
};
