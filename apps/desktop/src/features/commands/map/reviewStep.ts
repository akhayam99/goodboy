import type { SessionId } from '@goodboy/types';
import { openReviewComment } from '../../resolve/openReviewComment';
import { rowStateOf, threadRowsOf } from '../../resolve/reviewRows';
import type { ReviewCommentState } from '../../resolve/reviewCommentState';
import type { AppStore } from '../../../store/store';
import type { CommandPhrases } from '../commandPhrases';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { SessionArg } from './sessionArg';
import { sessionLabelOf } from './sessionLabelOf';

type Params = {
  readonly id: 'review.next' | 'review.previous';
  readonly delta: 1 | -1;
  readonly verb: string;
  readonly phrases: CommandPhrases;
};

type OpenParams = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

type TargetParams = OpenParams & {
  readonly delta: 1 | -1;
};

const DONE: ReadonlySet<ReviewCommentState> = new Set(['pushed', 'resolved']);

const openThreadIdsOf = ({ state, sessionId }: OpenParams): ReadonlyArray<string> =>
  threadRowsOf({ state, sessionId })
    .filter((row) => !DONE.has(rowStateOf({ state, sessionId, row })))
    .map((row) => row.thread.threadId);

const stepTargetOf = ({ state, sessionId, delta }: TargetParams): string | null => {
  const ids = openThreadIdsOf({ state, sessionId });
  const open = state.drawer;
  const current =
    open?.kind === 'conversation' && open.sessionId === sessionId ? open.payload.threadId : null;
  const index = current === null ? -1 : ids.indexOf(current);
  if (index === -1) {
    return (delta === 1 ? ids[0] : ids.at(-1)) ?? null;
  }
  return ids[index + delta] ?? null;
};

export const reviewStep = ({ id, delta, verb, phrases }: Params): AnyVoiceCommand =>
  commandFromStoreWrite<SessionArg>({
    command: {
      id,
      area: 'reviews',
      page: 'anywhere',
      args: { session: { kind: 'session', isScreenDefault: true } },
      effect: 'navigate',
      risk: 'read',
      undo: 'none',
      phrases,
      pre: ({ args, state }) =>
        stepTargetOf({ state, sessionId: args.session, delta }) === null
          ? { reason: 'There is no other open review comment.' }
          : null,
      describe: ({ args, state }) =>
        `${verb} in ${sessionLabelOf({ state, sessionId: args.session })}`,
      run: async ({ args, env }) => {
        const state = env.getState();
        const threadId = stepTargetOf({ state, sessionId: args.session, delta });
        if (threadId === null) {
          return { isOk: false, reason: 'There is no other open review comment.' };
        }
        openReviewComment({ navigate: state.navigate, sessionId: args.session, threadId });
        return { isOk: true, touched: [{ kind: 'reviewThread', id: threadId }] };
      },
    },
  });
