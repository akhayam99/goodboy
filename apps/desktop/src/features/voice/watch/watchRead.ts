export type WatchRead = {
  readonly isGone: boolean;
  readonly isMet: boolean;
  readonly headSha: string | null;
};

export const GONE: WatchRead = { isGone: true, isMet: false, headSha: null };
