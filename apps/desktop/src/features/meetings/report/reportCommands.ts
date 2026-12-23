import { cliModelId } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';

export type ReportRunResult = Readonly<{
  stdout: string;
  stderr: string;
  exitCode: number | null;
  isTimedOut: boolean;
  isHistoryOff: boolean;
}>;

type RunParams = {
  readonly providerId: ProviderId;
  readonly model: string;
  readonly binary: string;
  readonly userMessage: string;
  readonly systemPrompt: string;
  readonly effort: string;
  readonly runId: string;
};

type CancelParams = {
  readonly runId: string;
};

export const reportCommands = {
  run: ({
    providerId,
    model,
    binary,
    userMessage,
    systemPrompt,
    effort,
    runId,
  }: RunParams): Promise<ReportRunResult> =>
    invokeCommand<ReportRunResult>('meeting_report_run', {
      args: {
        providerId,
        model: cliModelId({ provider: providerId, model }),
        binary,
        userMessage,
        systemPrompt,
        effort,
        runId,
      },
    }),
  cancel: ({ runId }: CancelParams): Promise<void> =>
    invokeCommand<void>('meeting_report_cancel', { runId }),
};
