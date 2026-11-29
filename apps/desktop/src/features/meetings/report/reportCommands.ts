import type { MeetingId } from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';

export type ReportRunResult = Readonly<{
  stdout: string;
  stderr: string;
  exitCode: number | null;
  isTimedOut: boolean;
  isHistoryOff: boolean;
}>;

type RunParams = {
  readonly providerId: string;
  readonly model: string;
  readonly binary: string;
  readonly userMessage: string;
  readonly systemPrompt: string;
  readonly runId: string;
};

type CancelParams = {
  readonly runId: string;
};

export type LineTarget =
  | { readonly kind: 'speaker'; readonly speakerKey: string }
  | { readonly kind: 'mic' }
  | { readonly kind: 'unlabelledCall' };

type RemoveParams = {
  readonly meetingId: MeetingId;
  readonly target: LineTarget;
};

export const reportCommands = {
  run: ({
    providerId,
    model,
    binary,
    userMessage,
    systemPrompt,
    runId,
  }: RunParams): Promise<ReportRunResult> =>
    invokeCommand<ReportRunResult>('meeting_report_run', {
      args: { providerId, model, binary, userMessage, systemPrompt, runId },
    }),
  cancel: ({ runId }: CancelParams): Promise<void> =>
    invokeCommand<void>('meeting_report_cancel', { runId }),
  removeLines: ({ meetingId, target }: RemoveParams): Promise<number> =>
    invokeCommand<number>('transcript_remove_lines', { meetingId, target }),
};
