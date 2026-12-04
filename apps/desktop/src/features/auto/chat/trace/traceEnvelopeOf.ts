import { listField, recordField, textField } from '../readJson';

export type TraceEnvelope = Readonly<{
  verdict: 'ok' | 'not_ok' | 'blocked' | null;
  said: string | null;
  needs: string | null;
  notes: ReadonlyArray<string>;
}>;

type Params = {
  readonly result: unknown;
};

type VerdictParams = {
  readonly value: string | null;
};

const verdictOf = ({ value }: VerdictParams): TraceEnvelope['verdict'] => {
  if (value === 'ok' || value === 'not_ok' || value === 'blocked') {
    return value;
  }
  return null;
};

export const traceEnvelopeOf = ({ result }: Params): TraceEnvelope | null => {
  const declared = recordField({ source: result, key: 'declared' });
  const envelope = recordField({ source: declared, key: 'envelope' });
  if (envelope === null) {
    return null;
  }
  return {
    verdict: verdictOf({ value: textField({ source: envelope, key: 'verdict' }) }),
    said: textField({ source: envelope, key: 'said' }),
    needs: textField({ source: envelope, key: 'needs' }),
    notes: listField({ source: envelope, key: 'notes' }).flatMap((note: unknown) =>
      typeof note === 'string' && note.trim() !== '' ? [note.trim()] : [],
    ),
  };
};
