import { formatError } from '@goodboy/ui';
import type { ExtractedScribeText } from '@goodboy/core/context';
import {
  isUntouchedScribeBody,
  referenceLinesOf,
  signScribeBody,
} from '../../../slices/scribe/scribeSignature';
import type { PublishScribeParams, ScribePublication } from '../ports';
import type { LiveHost } from './liveHostOf';

const SCRIBE_NO_TEXT = 'Scribe wrote no title or description.';
const SCRIBE_NOT_LIVE = 'The pull request is not open on the host, so its text was not updated.';
const NO_CONNECTION =
  'The host connection of this pull request is not available, so its text was not updated.';
const UNKNOWN_MOUNT = 'This mount is not part of the conversation, so no text was updated.';

type Params = Readonly<{
  host: LiveHost | null;
  params: PublishScribeParams;
}>;

type BodyParams = {
  readonly output: ExtractedScribeText;
  readonly currentBody: string;
};

const signedBodyOf = ({ output, currentBody }: BodyParams): string | null => {
  if (output.prBody === null) {
    return null;
  }
  const references = referenceLinesOf({ body: currentBody });
  return signScribeBody({
    body: references.length === 0 ? output.prBody : `${output.prBody}\n\n${references.join('\n')}`,
  });
};

type FailedParams = {
  readonly error: unknown;
};

const failedOf = ({ error }: FailedParams): ScribePublication => ({
  kind: 'failed',
  message: formatError(error),
});

export const editLivePullRequest = async ({ host, params }: Params): Promise<ScribePublication> => {
  const { output } = params;
  if (output.prTitle === null && output.prBody === null) {
    return { kind: 'failed', message: SCRIBE_NO_TEXT };
  }
  if (host === null) {
    return { kind: 'failed', message: UNKNOWN_MOUNT };
  }
  try {
    await host.refresh();
  } catch (error) {
    return failedOf({ error });
  }
  const port = host.port();
  if (port === null) {
    return { kind: 'failed', message: NO_CONNECTION };
  }
  const outcome = await port.read().then(
    (read) => ({ kind: 'read' as const, read }),
    (error: unknown) => ({ kind: 'error' as const, error }),
  );
  if (outcome.kind === 'error') {
    return failedOf({ error: outcome.error });
  }
  const { read } = outcome;
  if (read.state === 'merged' || read.state === 'closed') {
    return { kind: 'failed', message: SCRIBE_NOT_LIVE };
  }
  const opened = {
    kind: 'opened' as const,
    number: read.number,
    url: read.url,
    headSha: read.headSha,
  };
  const body = signedBodyOf({ output, currentBody: read.body });
  const title = output.prTitle ?? undefined;
  const isTitleStale = title !== undefined && title !== read.title;
  const isBodyStale = body !== null && body !== read.body;
  if (!isTitleStale && !isBodyStale) {
    return { ...opened, isKept: false };
  }
  if (!isUntouchedScribeBody({ body: read.body })) {
    return { ...opened, isKept: true };
  }
  try {
    if (title !== undefined && isTitleStale) {
      await port.updateTitle({ title });
    }
    if (body !== null && isBodyStale) {
      await port.updateBody({ body });
    }
  } catch (error) {
    return failedOf({ error });
  }
  return { ...opened, isKept: false };
};
