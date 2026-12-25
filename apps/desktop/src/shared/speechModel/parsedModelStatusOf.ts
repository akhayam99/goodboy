import type { ModelFailureKind, ModelState, ModelStatus } from './transcribeTypes';

type Params = {
  readonly value: unknown;
};

type FieldParams = {
  readonly record: object;
  readonly key: string;
};

const STATES: ReadonlyArray<ModelState> = [
  'not-offered',
  'unpublished',
  'idle',
  'queued',
  'verifying',
  'downloading',
  'ready',
  'failed',
];

const FAILURES: ReadonlyArray<ModelFailureKind> = [
  'low-disk',
  'network',
  'missing',
  'checksum',
  'corrupt',
  'disk',
];

const numberFieldOf = ({ record, key }: FieldParams): number | null => {
  const value: unknown = Reflect.get(record, key);
  return typeof value === 'number' ? value : null;
};

const stringFieldOf = ({ record, key }: FieldParams): string | null => {
  const value: unknown = Reflect.get(record, key);
  return typeof value === 'string' ? value : null;
};

export const parsedModelStatusOf = ({ value }: Params): ModelStatus | null => {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const revision = numberFieldOf({ record: value, key: 'revision' });
  const sizeBytes = numberFieldOf({ record: value, key: 'sizeBytes' });
  const doneBytes = numberFieldOf({ record: value, key: 'doneBytes' });
  const rawState = stringFieldOf({ record: value, key: 'state' });
  const model = stringFieldOf({ record: value, key: 'model' });
  const state = STATES.find((known) => known === rawState);
  if (
    revision === null ||
    sizeBytes === null ||
    doneBytes === null ||
    model === null ||
    state === undefined
  ) {
    return null;
  }
  const rawFailure = stringFieldOf({ record: value, key: 'failure' });
  return {
    revision,
    state,
    model,
    sizeBytes,
    doneBytes,
    failure: FAILURES.find((known) => known === rawFailure) ?? null,
    message: stringFieldOf({ record: value, key: 'message' }),
  };
};
