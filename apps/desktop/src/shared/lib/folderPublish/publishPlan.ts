import type { FirstCommitPlan } from '@goodboy/types';

export type HeldKey = 'private_key' | 'token';

export type SecretHint =
  { readonly kind: 'line'; readonly line: number } | { readonly kind: 'unreadable' };

export type SecretVersion = Readonly<{
  blob: string;
  commit: string | null;
  date: number | null;
  title: string | null;
  held: HeldKey | null;
  hint: SecretHint | null;
}>;

export type HistorySecret = Readonly<{
  path: string;
  versions: ReadonlyArray<SecretVersion>;
}>;

export type LookedAt = Readonly<{
  path: string;
  blobs: ReadonlyArray<string>;
}>;

export type PublishPlan = FirstCommitPlan &
  Readonly<{
    listId: string;
    settledCommit: string | null;
    historySecrets?: ReadonlyArray<HistorySecret>;
  }>;
