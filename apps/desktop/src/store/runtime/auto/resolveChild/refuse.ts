import type { AutoRefusalCode, MountNote } from '@goodboy/core/auto';
import type { ResolvedDelegateChild } from './resolvedDelegateChild';

type RefuseParams = {
  readonly slot: number;
  readonly code: AutoRefusalCode;
  readonly message: string;
  readonly latestRevision?: number | null;
  readonly mount?: MountNote | null;
};

export const refuse = ({
  slot,
  code,
  message,
  latestRevision,
  mount,
}: RefuseParams): ResolvedDelegateChild => ({
  kind: 'refused',
  refusal: {
    slot,
    code,
    message,
    ...(latestRevision === undefined ? {} : { latestRevision }),
    ...(mount === undefined || mount === null ? {} : { mount }),
  },
});
