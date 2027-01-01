export type RepoTrustState = 'none' | 'trusted' | 'ask' | 'declined' | 'fork';

export type RepoInspection = {
  readonly repoKey: string;
  readonly state: RepoTrustState;
  readonly files: ReadonlyArray<string>;
  readonly digest: string | null;
  readonly digestBeforeSkills: string | null;
  readonly isOutside: boolean;
};

export type TrustEntry = {
  readonly repoKey: string;
  readonly digest: string;
  readonly isTrusted: boolean;
};
