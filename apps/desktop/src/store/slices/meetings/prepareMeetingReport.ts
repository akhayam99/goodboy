import { getCheapModel, getDefaultBinary } from '@goodboy/core/providers';
import {
  listMeetingSpeakers,
  readMeeting,
  readMeetingTranscript,
  saveMeetingReport,
} from '@goodboy/db/meetings';
import {
  brandId,
  type MeetingId,
  type MeetingReport,
  type MeetingReportId,
  type MeetingTranscriptLine,
} from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { autoRoutableProviders } from '../../../features/providers/autoRoutableProviders';
import { REPORT_COPY } from '../../../features/meetings/report/reportCopy';
import { reportCommands } from '../../../features/meetings/report/reportCommands';
import { reportMergeOf, type ReportPart } from '../../../features/meetings/report/reportMergeOf';
import { reportOutputOf } from '../../../features/meetings/report/reportOutputOf';
import { reportPartsOf } from '../../../features/meetings/report/reportPartsOf';
import { reportPayloadOf } from '../../../features/meetings/report/reportPayloadOf';
import {
  REPORT_SYSTEM_PROMPT,
  reportUserMessageOf,
} from '../../../features/meetings/report/reportPromptOf';
import { reportWordsOf } from '../../../features/meetings/report/reportWordsOf';
import { speakerNamesOf } from '../../../features/meetings/transcriptOf';
import { selectTaskModel } from '../../runtime/models/selectTaskModel';
import { CHECK_STATE } from '../notifications/errorRecovery';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import type { SliceDeps } from '../../slice-types';
import { MEETING_DELETED_LINE } from './meetingsErrors';

const REPORT_PROVIDER = 'anthropic';

const reportWrites = createLatestOnly();
const activeRuns = new Map<MeetingId, string>();

type Params = {
  readonly meetingId: MeetingId;
  readonly now: number;
};

type RunPartParams = {
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly names: ReadonlyMap<string, string>;
  readonly model: string;
  readonly meetingId: MeetingId;
  readonly isCurrent: () => boolean;
};

const runPart = async ({
  lines,
  names,
  model,
  meetingId,
  isCurrent,
}: RunPartParams): Promise<ReportPart | null> => {
  const runId = crypto.randomUUID();
  activeRuns.set(meetingId, runId);
  const result = await reportCommands.run({
    providerId: REPORT_PROVIDER,
    model,
    binary: getDefaultBinary(REPORT_PROVIDER),
    userMessage: reportUserMessageOf({ payload: reportPayloadOf({ lines, names }) }),
    systemPrompt: REPORT_SYSTEM_PROMPT,
    runId,
  });
  if (!isCurrent()) {
    return null;
  }
  if (result.isTimedOut) {
    throw new Error(REPORT_COPY.timedOutLine);
  }
  if ((result.exitCode ?? 0) !== 0 && result.stdout.trim() === '') {
    throw new Error(result.stderr.trim() === '' ? REPORT_COPY.invalidLine : result.stderr.trim());
  }
  const first = lines[0];
  return {
    startMs: first?.startMs ?? 0,
    output: reportOutputOf({ providerId: REPORT_PROVIDER, stdout: result.stdout }),
  };
};

export const prepareMeetingReport = ({ get }: SliceDeps) => {
  return async ({ meetingId, now }: Params): Promise<CommitResult<MeetingReport | null>> => {
    const key = `meeting-report:${meetingId}`;
    const previousRun = activeRuns.get(meetingId);
    if (previousRun !== undefined) {
      void reportCommands.cancel({ runId: previousRun }).catch((error: unknown) =>
        get().reportError({
          recovery: CHECK_STATE,
          title: "Couldn't stop the old report",
          error,
        }),
      );
    }
    const claimed = reportWrites.claim({ key });
    const result = await commitAfterConfirm<MeetingReport | null>({
      get,
      failureTitle: REPORT_COPY.failedLabel,
      target: {},
      step: async () => {
        const db = tauriDatabase;
        if ((await readMeeting({ db, meetingId })) === null) {
          throw new Error(MEETING_DELETED_LINE);
        }
        const [lines, speakers] = await Promise.all([
          readMeetingTranscript({ db, meetingId }),
          listMeetingSpeakers({ db, meetingId }),
        ]);
        if (reportWordsOf({ lines }) === 0) {
          throw new Error(REPORT_COPY.noTranscriptLine);
        }
        const state = get();
        const isConnected = autoRoutableProviders({ providers: state.providers }).includes(
          REPORT_PROVIDER,
        );
        if (!isConnected) {
          throw new Error(REPORT_COPY.noClaudeLine);
        }
        const preferred = selectTaskModel({ state, task: 'summarizer' });
        const model =
          preferred.providerId === REPORT_PROVIDER
            ? preferred.model
            : getCheapModel(REPORT_PROVIDER);
        const names = speakerNamesOf({ speakers });
        const parts: Array<ReportPart> = [];
        for (const part of reportPartsOf({ lines })) {
          const done = await runPart({
            lines: part,
            names,
            model,
            meetingId,
            isCurrent: claimed.isCurrent,
          });
          if (done === null) {
            return null;
          }
          parts.push(done);
        }
        if (!claimed.isCurrent() || (await readMeeting({ db, meetingId })) === null) {
          return null;
        }
        const merged = reportMergeOf({ parts });
        const report: MeetingReport = {
          id: brandId<MeetingReportId>({ value: crypto.randomUUID() }),
          meetingId,
          provider: REPORT_PROVIDER,
          model,
          wordsSent: reportWordsOf({ lines }),
          summary: merged.summary,
          decisionsJson: JSON.stringify(merged.decisions),
          actionsJson: JSON.stringify(merged.actions),
          createdAt: now,
          updatedAt: now,
        };
        await saveMeetingReport({ db, report });
        return report;
      },
      commit: () => undefined,
    });
    if (claimed.isCurrent()) {
      activeRuns.delete(meetingId);
      await get().loadMeetingPage({ meetingId, now });
    }
    return result;
  };
};
