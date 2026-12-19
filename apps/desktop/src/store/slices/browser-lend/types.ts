import type { SessionId } from '@goodboy/types';

export type BrowserLendReadKind = 'page' | 'console';

export type BrowserLendRead = {
  readonly at: number;
  readonly what: BrowserLendReadKind;
  readonly role: string;
};

export type BrowserLendEndReason = 'origin' | 'taken' | 'closed' | 'session' | 'window';

export type BrowserLend = {
  readonly tabId: string;
  readonly sessionId: SessionId;
  readonly origin: string;
  readonly state: 'lent' | 'ended';
  readonly endReason: BrowserLendEndReason | null;
  readonly lastRead: BrowserLendRead | null;
  readonly readKinds: ReadonlyArray<BrowserLendReadKind>;
};

export type TabLend = {
  readonly tabId: string;
  readonly sessionId: SessionId;
  readonly origin: string;
  readonly lentAt: number;
  readonly lastRead: BrowserLendRead | null;
};

export type BrowserLendEvent = {
  readonly tabId: string;
  readonly sessionId: SessionId;
  readonly origin: string;
  readonly state: 'lent' | 'ended';
  readonly endReason: BrowserLendEndReason | null;
  readonly lastRead: BrowserLendRead | null;
};

export type LendOutcome =
  | { readonly kind: 'done' }
  | { readonly kind: 'stale' }
  | { readonly kind: 'refused'; readonly error: unknown };

export type LoadLendsParams = {
  readonly sessionId: SessionId;
};

export type LendTabParams = {
  readonly tabId: string;
  readonly sessionId: SessionId;
};

export type ApplyLendEventParams = {
  readonly event: BrowserLendEvent;
};
