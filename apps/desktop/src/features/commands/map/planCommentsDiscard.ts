import type { ArtifactComment } from '@goodboy/types';
import { pluralize } from '../../../shared/utils/pluralize';
import type { AppStore } from '../../../store/store';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { artifactTargetOf } from './artifactTargetOf';
import { artifactTitleOf } from './artifactTitleOf';
import { SEEN_CHANGED } from './seenChanged';
import { seenTextOf } from './seenTextOf';

type PlanArgs = {
  readonly artifact: string;
};

type ReadParams = {
  readonly args: PlanArgs;
  readonly state: AppStore;
};

const NONE = 'There are no unsent comments on that plan.';

const draftsOf = ({ args, state }: ReadParams): ReadonlyArray<ArtifactComment> => {
  const target = artifactTargetOf({ state, artifactId: args.artifact });
  if (target === null) {
    return [];
  }
  return (state.artifactComments[target.sessionId] ?? []).filter(
    (comment) => comment.artifactId === args.artifact && comment.status === 'draft',
  );
};

const idsOf = ({ args, state }: ReadParams): string =>
  draftsOf({ args, state })
    .map((comment) => comment.id)
    .sort()
    .join(',');

export const PLAN_COMMENTS_DISCARD: AnyVoiceCommand = commandFromStoreWrite<PlanArgs>({
  command: {
    id: 'planComments.discard',
    area: 'plans',
    page: 'anywhere',
    args: { artifact: { kind: 'artifact' } },
    effect: 'delete',
    risk: 'confirm',
    undo: 'none',
    verb: 'Discard',
    phrases: {
      it: ['scarta i miei commenti sul piano', 'butta i commenti non inviati'],
      en: ['discard my comments on the plan', 'drop the unsent plan comments'],
    },
    pre: ({ args, state }) => (draftsOf({ args, state }).length === 0 ? { reason: NONE } : null),
    seen: ({ args, state }) => ({ drafts: idsOf({ args, state }) }),
    describe: ({ args, state }) =>
      `Discard ${pluralize(draftsOf({ args, state }).length, 'unsent comment')} on ${artifactTitleOf({ state, artifactId: args.artifact })}`,
    run: async ({ args, env, seen }) => {
      const state = env.getState();
      const drafts = draftsOf({ args, state });
      if (drafts.length === 0) {
        return { isOk: false, reason: NONE };
      }
      if (seenTextOf({ seen, name: 'drafts' }) !== idsOf({ args, state })) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      const results = await Promise.allSettled(
        drafts.map((draft) =>
          state.removeArtifactComment({ sessionId: draft.sessionId, commentId: draft.id }),
        ),
      );
      const isAllRemoved = results.every((result) => result.status === 'fulfilled' && result.value);
      if (!isAllRemoved) {
        return { isOk: false, reason: "Some comments couldn't be discarded." };
      }
      return { isOk: true, touched: [{ kind: 'artifact', id: args.artifact }] };
    },
  },
});
