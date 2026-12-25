import { getDefaultBinary, providerRunFailureOf } from '@goodboy/core/providers';
import {
  listMeetingSpeakers,
  readMeeting,
  readMeetingReport,
  readMeetingTranscript,
  saveMeetingReport,
} from '@goodboy/db/meetings';
import {
  brandId,
  type EffortLevel,
  type MeetingId,
  type MeetingReport,
  type MeetingReportId,
  type MeetingTranscriptLine,
  type ProviderId,
} from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { autoRoutableProviders } from '../../../features/providers/autoRoutableProviders';
import { HelperTaskError } from '../../../features/providers/failure/HelperTaskError';
import { providerFailureLineOf } from '../../../features/providers/failure/providerFailureLineOf';
import { providersOutLineOf } from '../../../features/providers/failure/providersOutLineOf';
import { helperOutageOf } from '../providerLimits/helperOutageOf';
import { redactSecrets } from '../../../shared/utils/redactSecrets';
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
import { formatError } from '@goodboy/ui';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { ReportedError, isReportedError } from '../notifications/reportedError';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import type { SliceDeps } from '../../slice-types';
import { isMeetingOpen } from './isMeetingOpen';
import { MEETING_DELETED_LINE } from './meetingsErrors';

export const reportWrites = createLatestOnly();
export const activeReportRuns = new Map<MeetingId, string>();

type Params = {
  readonly meetingId: MeetingId;
  readonly now: number;
  readonly provider: ProviderId;
  readonly model: string;
  readonly effort: EffortLevel;
  readonly hint?: string;
};

type RunPartParams = {
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly names: ReadonlyMap<string, string>;
  readonly provider: ProviderId;
  readonly model: string;
  readonly effort: EffortLevel;
  readonly meetingId: MeetingId;
  readonly hint: string;
  readonly isCurrent: () => boolean;
};

const runPart = async ({
  lines,
  names,
  provider,
  model,
  effort,
  meetingId,
  hint,
  isCurrent,
}: RunPartParams): Promise<ReportPart | null> => {
  if (!isCurrent()) {
    return null;
  }
  const runId = crypto.randomUUID();
  activeReportRuns.set(meetingId, runId);
  const result = await reportCommands.run({
    providerId: provider,
    model,
    binary: getDefaultBinary(provider),
    userMessage: reportUserMessageOf({ payload: reportPayloadOf({ lines, names }), hint }),
    systemPrompt: REPORT_SYSTEM_PROMPT,
    effort,
    runId,
  });
  if (!isCurrent()) {
    return null;
  }
  const failure = providerRunFailureOf({ providerId: provider, ...result });
  if (failure !== null) {
    const { cause, providerId, reason, raw } = failure;
    const line = providerFailureLineOf({ cause, providerId, hasReason: reason !== null });
    const detail = raw === '' ? null : redactSecrets({ text: raw });
    throw new HelperTaskError({ failure: { providerId, cause, line, detail } });
  }
  const first = lines[0];
  return {
    startMs: first?.startMs ?? 0,
    output: reportOutputOf({ providerId: provider, stdout: result.stdout }),
  };
};

export const prepareMeetingReport = ({ get }: SliceDeps) => {
  return async ({
    meetingId,
    now,
    provider,
    model,
    effort,
    hint = '',
  }: Params): Promise<CommitResult<MeetingReport | null>> => {
    const key = `meeting-report:${meetingId}`;
    const previousRun = activeReportRuns.get(meetingId);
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
    const writeReport = async (): Promise<MeetingReport | null> => {
      const db = tauriDatabase;
      if ((await readMeeting({ db, meetingId })) === null) {
        throw new Error(MEETING_DELETED_LINE);
      }
      const seenStamp = (await readMeetingReport({ db, meetingId }))?.updatedAt ?? null;
      const [lines, speakers] = await Promise.all([
        readMeetingTranscript({ db, meetingId }),
        listMeetingSpeakers({ db, meetingId }),
      ]);
      if (reportWordsOf({ lines }) === 0) {
        throw new Error(REPORT_COPY.noTranscriptLine);
      }
      const state = get();
      const isConnected = autoRoutableProviders({ providers: state.providers }).includes(provider);
      if (!isConnected) {
        throw new Error(REPORT_COPY.noAgentLine);
      }
      const out = helperOutageOf({ get, sessionId: null, providerId: provider });
      if (out?.isRefused === true) {
        const line = providersOutLineOf({ outs: [out] });
        const { cause, providerId } = out;
        throw new HelperTaskError({ failure: { providerId, cause, line, detail: null } });
      }
      const names = speakerNamesOf({ speakers });
      const parts: Array<ReportPart> = [];
      for (const part of reportPartsOf({ lines })) {
        const done = await runPart({
          lines: part,
          names,
          provider,
          model,
          effort,
          meetingId,
          hint,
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
      const savedStamp = (await readMeetingReport({ db, meetingId }))?.updatedAt ?? null;
      if (savedStamp !== seenStamp) {
        return null;
      }
      const merged = reportMergeOf({ parts });
      const report: MeetingReport = {
        id: brandId<MeetingReportId>({ value: crypto.randomUUID() }),
        meetingId,
        provider,
        model,
        wordsSent: reportWordsOf({ lines }),
        summary: merged.summary,
        decisionsJson: JSON.stringify(merged.decisions),
        actionsJson: JSON.stringify(merged.actions),
        ask: hint.trim(),
        sectionsJson: JSON.stringify(merged.sections),
        createdAt: now,
        updatedAt: now,
      };
      await saveMeetingReport({ db, report });
      return report;
    };
    const result = await commitAfterConfirm<MeetingReport | null>({
      get,
      failureTitle: REPORT_COPY.failedLabel,
      target: {},
      step: async () => {
        try {
          return await writeReport();
        } catch (error) {
          if (isReportedError(error) || !isMeetingOpen({ state: get(), meetingId })) {
            throw error;
          }
          await get().reportError({
            recovery: CHECK_STATE,
            title: REPORT_COPY.failedLabel,
            error,
            isRead: true,
          });
          throw new ReportedError(formatError(error));
        }
      },
      commit: () => undefined,
    });
    if (claimed.isCurrent()) {
      activeReportRuns.delete(meetingId);
      await get().loadMeetingPage({ meetingId });
    }
    return result;
  };
};
