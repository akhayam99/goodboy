export type ModelState =
  | 'not-offered'
  | 'unpublished'
  | 'idle'
  | 'queued'
  | 'verifying'
  | 'downloading'
  | 'ready'
  | 'failed';

export type ModelFailureKind = 'low-disk' | 'network' | 'missing' | 'checksum' | 'corrupt' | 'disk';

export type ModelStatus = {
  readonly revision: number;
  readonly state: ModelState;
  readonly model: string;
  readonly sizeBytes: number;
  readonly doneBytes: number;
  readonly failure: ModelFailureKind | null;
  readonly message: string | null;
};
