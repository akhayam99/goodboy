export type WriteSetEntry = {
  readonly path: string;
  readonly token: string | null;
};

export type WriteSetLease = {
  readonly isGranted: boolean;
  readonly entries: ReadonlyArray<WriteSetEntry>;
  readonly blockedPath: string | null;
  readonly blockedBy: string | null;
};

export type AcquireWriteSetParams = {
  readonly paths: ReadonlyArray<string>;
  readonly holder: string;
  readonly isInLine?: boolean;
};

export type ReleaseWriteSetParams = {
  readonly entries: ReadonlyArray<WriteSetEntry>;
  readonly holder: string;
};
