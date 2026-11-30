import type { ModelStatus } from '../transcribeTypes';

const MODEL_BYTES = 574_000_000;

export const modelStatusOf = ({
  revision = 1,
  state = 'idle',
  model = 'large-v3-turbo',
  sizeBytes = MODEL_BYTES,
  doneBytes = 0,
  failure = null,
  message = null,
}: Partial<ModelStatus>): ModelStatus => ({
  revision,
  state,
  model,
  sizeBytes,
  doneBytes,
  failure,
  message,
});
