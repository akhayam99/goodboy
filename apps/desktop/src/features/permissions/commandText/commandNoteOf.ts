import { askReader } from '../../../shared/platform/askReader';
import { formatDuration } from '../../../shared/utils/time/formatDuration';

type Params = {
  readonly toolName: string;
  readonly input: unknown;
};

export const commandNoteOf = ({ toolName, input }: Params): string | null => {
  if (
    askReader().commandToolOf({ toolName }) === null ||
    typeof input !== 'object' ||
    input === null
  ) {
    return null;
  }
  const isInBackground = Reflect.get(input, 'run_in_background') === true;
  const timeout: unknown = Reflect.get(input, 'timeout');
  const limit =
    typeof timeout === 'number' && timeout > 0
      ? (formatDuration({ durationMs: timeout }) ?? `${timeout} ms`)
      : null;
  if (limit === null) {
    return isInBackground ? 'Runs in the background.' : null;
  }
  return isInBackground
    ? `Runs in the background, with a timeout of ${limit}.`
    : `Runs with a timeout of ${limit}.`;
};
