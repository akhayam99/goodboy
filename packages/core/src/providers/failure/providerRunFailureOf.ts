import type { ProviderId } from '@goodboy/types';
import { extractAuxOutput, type AuxOutput } from '../aux-output';
import { classifyProviderError } from './classifyProviderError';
import { reasonInJson } from './reasonInJson';
import type { ProviderErrorClassification, ProviderFailure } from './types';
import { withoutCliNoise } from './withoutCliNoise';

export type ProviderRunEnd = Readonly<{
  providerId: ProviderId;
  exitCode: number | null;
  stdout: string;
  stderr: string;
  isTimedOut?: boolean;
}>;

type OutputParams = {
  readonly output: AuxOutput;
};

type TextParams = {
  readonly text: string;
};

type CauseParams = {
  readonly reason: string | null;
  readonly isTimedOut: boolean;
};

const RAW_MAX_CHARS = 4_000;
const REASON_MAX_CHARS = 400;
const REASON_MAX_LINES = 3;

const UNNAMED_REASON = /^(?:(?:provider|codex|opencode) reported an error|error(?:_[a-z]+)*)$/;

const reasonIn = ({ text }: TextParams): string | null => {
  const clean = withoutCliNoise({ text: reasonInJson({ text: text.trim() }) });
  if (clean === '' || UNNAMED_REASON.test(clean)) {
    return null;
  }
  return clean.split('\n').slice(-REASON_MAX_LINES).join('\n').slice(0, REASON_MAX_CHARS);
};

const eventReasonOf = ({ output }: OutputParams): string | null =>
  output.isError ? reasonIn({ text: output.errorMessage ?? '' }) : null;

const plainStdoutOf = ({ text }: TextParams): string =>
  text
    .split('\n')
    .filter((line) => !line.trim().startsWith('{'))
    .join('\n');

const endCauseOf = ({ reason, isTimedOut }: CauseParams): ProviderErrorClassification => {
  const cause: ProviderErrorClassification =
    reason === null ? { kind: 'other' } : classifyProviderError({ message: reason });
  return isTimedOut && cause.kind === 'other' ? { kind: 'timeout' } : cause;
};

export const providerRunFailureOf = ({
  providerId,
  exitCode,
  stdout,
  stderr,
  isTimedOut = false,
}: ProviderRunEnd): ProviderFailure | null => {
  const output = extractAuxOutput({ providerId, stdout });
  const isKilledSilent = exitCode === null && output.text === '';
  const isFailed = isTimedOut || output.isError || (exitCode ?? 0) !== 0 || isKilledSilent;
  if (!isFailed) {
    return null;
  }
  const reason =
    eventReasonOf({ output }) ??
    reasonIn({ text: stderr }) ??
    reasonIn({ text: plainStdoutOf({ text: stdout }) });
  return {
    providerId,
    cause: endCauseOf({ reason, isTimedOut }),
    reason,
    raw: [output.errorMessage ?? plainStdoutOf({ text: stdout }), stderr]
      .map((part) => part.trim())
      .filter((part) => part !== '')
      .join('\n')
      .slice(-RAW_MAX_CHARS),
  };
};
