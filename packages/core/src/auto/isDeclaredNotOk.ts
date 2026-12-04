import { isRecord } from '@goodboy/types/helpers';
import { storedEnvelopeOf } from './envelope';

type Params = {
  readonly result: unknown;
};

export const isDeclaredNotOk = ({ result }: Params): boolean => {
  if (!isRecord(result) || !isRecord(result['declared'])) {
    return false;
  }
  const verdict = storedEnvelopeOf({ value: result['declared']['envelope'] })?.verdict ?? null;
  return verdict === 'not_ok' || verdict === 'blocked';
};
