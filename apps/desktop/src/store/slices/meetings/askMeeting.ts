import { getCheapModel } from '@goodboy/core/providers';
import type { MeetingId } from '@goodboy/types';
import { autoRoutableProviders } from '../../../features/providers/autoRoutableProviders';
import { ASK_COPY } from '../../../features/meetings/ask/askCopy';
import { ASK_PROVIDER, askAboutMeeting } from '../../../features/meetings/ask/askAboutMeeting';
import { reportCommands } from '../../../features/meetings/report/reportCommands';
import { tauriDatabase } from '../../../shared/lib/db';
import { selectTaskModel } from '../../runtime/models/selectTaskModel';
import { CHECK_STATE } from '../notifications/errorRecovery';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import type { SliceDeps } from '../../slice-types';

export type AskMeetingOutcome =
  | { readonly kind: 'answered'; readonly answer: string; readonly words: number }
  | { readonly kind: 'blocked'; readonly line: string }
  | { readonly kind: 'stale' };

type Params = {
  readonly meetingId: MeetingId;
  readonly question: string;
};

const askWrites = createLatestOnly();
const activeRuns = new Map<MeetingId, string>();

export const askMeeting = ({ get }: SliceDeps) => {
  return async ({ meetingId, question }: Params): Promise<CommitResult<AskMeetingOutcome>> => {
    const previousRun = activeRuns.get(meetingId);
    if (previousRun !== undefined) {
      void reportCommands.cancel({ runId: previousRun }).catch((error: unknown) =>
        get().reportError({
          recovery: CHECK_STATE,
          title: "Couldn't stop the old question",
          error,
        }),
      );
    }
    const claimed = askWrites.claim({ key: `meeting-ask:${meetingId}` });
    const runId = crypto.randomUUID();
    const result = await commitAfterConfirm<AskMeetingOutcome>({
      get,
      failureTitle: ASK_COPY.failedLabel,
      target: {},
      step: async () => {
        const state = get();
        const isConnected = autoRoutableProviders({ providers: state.providers }).includes(
          ASK_PROVIDER,
        );
        if (!isConnected) {
          return { kind: 'blocked', line: ASK_COPY.noClaudeLine };
        }
        const preferred = selectTaskModel({ state, task: 'summarizer' });
        const model =
          preferred.providerId === ASK_PROVIDER ? preferred.model : getCheapModel(ASK_PROVIDER);
        activeRuns.set(meetingId, runId);
        const asked = await askAboutMeeting({
          db: tauriDatabase,
          meetingId,
          question,
          model,
          runId,
          isCurrent: claimed.isCurrent,
        });
        if (!claimed.isCurrent() || asked.kind === 'stale') {
          return { kind: 'stale' };
        }
        if (asked.kind === 'answered') {
          return asked;
        }
        if (asked.kind === 'off') {
          return { kind: 'blocked', line: ASK_COPY.isOffLine };
        }
        if (asked.kind === 'noTranscript') {
          return { kind: 'blocked', line: ASK_COPY.noTranscriptLine };
        }
        return { kind: 'blocked', line: ASK_COPY.deletedLine };
      },
      commit: () => undefined,
    });
    if (claimed.isCurrent()) {
      activeRuns.delete(meetingId);
    }
    if (!result.isOk && !claimed.isCurrent()) {
      return { isOk: true, value: { kind: 'stale' } };
    }
    return result;
  };
};
