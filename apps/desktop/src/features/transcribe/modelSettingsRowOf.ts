import { formatBytes } from '../../shared/utils/formatBytes';
import { modelDownloadLineOf } from '../meetings/copy/modelDownloadLineOf';
import { modelStatusLineOf, type ModelLineAction } from './modelStatusLineOf';
import type { ModelStatus } from '../../shared/speechModel/transcribeTypes';
import { computerWord } from '../../shared/platform/computerWord';

export type ModelSettingsRowCopy = {
  readonly title: string;
  readonly lines: ReadonlyArray<string>;
  readonly tone: 'quiet' | 'problem';
  readonly action: ModelLineAction | null;
  readonly actionLabel: string | null;
};

type Params = {
  readonly status: ModelStatus | null;
  readonly hasFailed: boolean;
};

type QuietParams = {
  readonly title: string;
  readonly line: string;
};

const TITLE = 'Speech model';
const CHECKING = 'Checking the speech model.';
const UNAVAILABLE = "Transcription isn't available here.";

const quietRowOf = ({ title, line }: QuietParams): ModelSettingsRowCopy => ({
  title,
  lines: [line],
  tone: 'quiet',
  action: null,
  actionLabel: null,
});

export const modelSettingsRowOf = ({ status, hasFailed }: Params): ModelSettingsRowCopy => {
  if (status === null) {
    return quietRowOf({ title: TITLE, line: hasFailed ? UNAVAILABLE : CHECKING });
  }
  const line = modelStatusLineOf({ status, variant: 'settings' });
  if (line !== null) {
    const privacy =
      status.state === 'downloading'
        ? [modelDownloadLineOf({ modelName: status.model, sizeBytes: status.sizeBytes })]
        : [];
    return {
      title: TITLE,
      lines: [line.text, ...privacy],
      tone: line.tone,
      action: line.action,
      actionLabel: line.actionLabel,
    };
  }
  const size = formatBytes({ bytes: status.sizeBytes });
  switch (status.state) {
    case 'ready':
      return quietRowOf({ title: 'Speech model ready', line: `${status.model}, ${size} on disk` });
    case 'idle':
      return {
        title: TITLE,
        lines: [`I transcribe on this ${computerWord()} after a one time download of ${size}.`],
        tone: 'quiet',
        action: 'retry',
        actionLabel: 'Download speech model',
      };
    case 'queued':
    case 'verifying':
      return quietRowOf({ title: TITLE, line: CHECKING });
    case 'not-offered':
    case 'unpublished':
    case 'downloading':
    case 'failed':
      return quietRowOf({ title: TITLE, line: status.message ?? UNAVAILABLE });
    default: {
      const unreachable: never = status.state;
      return unreachable;
    }
  }
};
