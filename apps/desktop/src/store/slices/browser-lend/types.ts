import type { BrowserStepFacts, SessionId } from '@goodboy/types';

export type BrowserLendRead = {
  readonly at: number;
  readonly what: 'page' | 'console';
  readonly role: string;
};

export type BrowserLendEndReason = 'taken' | 'closed' | 'session' | 'window';

export type BrowserActKind = 'click' | 'type' | 'choose' | 'enter' | 'attach' | 'scroll';

export type BrowserAskKind = 'click' | 'type' | 'choose' | 'enter' | 'attach';

export type BrowserAskEnd =
  'pageMoved' | 'pageChanged' | 'controlGone' | 'covered' | 'pageSlow' | 'failed';

export type BrowserLendLastAct = {
  readonly at: number;
  readonly kind: BrowserActKind;
  readonly label: string;
  readonly text: string | null;
};

export type BrowserStepNow = Pick<
  BrowserStepFacts,
  'stepId' | 'what' | 'label' | 'option' | 'characters' | 'lines' | 'files' | 'startedAt'
>;

export type BrowserAskField = {
  readonly label: string;
  readonly value: string;
};

export type BrowserAskCause =
  | { readonly kind: 'money' | 'access' | 'address'; readonly quote: string }
  | { readonly kind: 'unread' };

export type BrowserLendAsk = {
  readonly id: string;
  readonly kind: BrowserAskKind;
  readonly label: string;
  readonly text: string | null;
  readonly askedAt: number;
  readonly also: string | null;
  readonly to: string | null;
  readonly fields: ReadonlyArray<BrowserAskField>;
  readonly moreFields: number;
  readonly isReplacing: boolean;
  readonly because: BrowserAskCause | null;
};

export type BrowserLendActFacts = {
  readonly canAct: boolean;
  readonly isCovered: boolean;
  readonly isActSupported: boolean;
  readonly lastAct: BrowserLendLastAct | null;
  readonly now: BrowserStepNow | null;
  readonly ask: BrowserLendAsk | null;
  readonly isAtSignIn: boolean;
  readonly isAway: boolean;
  readonly place: string | null;
  readonly isInsecure: boolean;
  readonly isReady: boolean;
  readonly generation: number;
  readonly askEnd: BrowserAskEnd | null;
};

export type BrowserLend = BrowserLendActFacts & {
  readonly tabId: string;
  readonly sessionId: SessionId;
  readonly origin: string;
};

export type TabLend = BrowserLend & {
  readonly lentAt: number;
  readonly lastRead: BrowserLendRead | null;
};

export type BrowserLendEvent = BrowserLend & {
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

export type StartBy = 'hand' | 'earlier';

export type LendSiteParams = LendTabParams & {
  readonly site: string;
  readonly start: StartBy;
  readonly isCovered: boolean;
};

export type TakeBackParams = LendTabParams & {
  readonly isByHand?: boolean;
};

export type BrowserStart = {
  readonly delegationId: string;
  readonly url: string;
  readonly site: string;
  readonly step: 'offered' | 'opening' | 'waiting' | 'starting' | 'failed';
  readonly by: StartBy;
  readonly isCovered: boolean;
  readonly tabId: string | null;
  readonly generation: number | null;
  readonly error: string | null;
};

export type OpenTabParams = {
  readonly sessionId: SessionId;
  readonly url: string;
  readonly site: string;
};

export type StartWorkParams = OpenTabParams & {
  readonly delegationId: string;
  readonly by: StartBy;
  readonly isCovered: boolean;
  readonly openTab: (params: OpenTabParams) => Promise<string>;
};

export type OfferStartParams = Pick<BrowserStart, 'delegationId' | 'url' | 'site' | 'isCovered'> & {
  readonly sessionId: SessionId;
};

export type CancelStartParams = {
  readonly sessionId: SessionId;
  readonly delegationId: string;
};

export type MoveStartParams = CancelStartParams & {
  readonly site: string;
};

export type BrowserWorkParams = {
  readonly sessionId: SessionId;
};

export type AnswerAskParams = LendTabParams & {
  readonly askId: string;
  readonly isAllowed: boolean;
};

export type ApplyLendEventParams = {
  readonly event: BrowserLendEvent;
};
