import type {
  InsertionLeadLine,
  TranscriptInsertion,
} from '../../../../shared/types/transcriptInsertion';
import type { ConversationRow } from '../../utils/conversationRows';
import { leadWindowsOf, type LeadWindow } from './leadWindowsOf';

type Params = {
  readonly rows: ReadonlyArray<ConversationRow>;
  readonly insertions: ReadonlyArray<TranscriptInsertion>;
  readonly shownKeys?: ReadonlySet<string>;
};

type Claims = Readonly<{
  claimedKeys: ReadonlySet<string>;
  linesByInsertion: ReadonlyMap<string, ReadonlyArray<InsertionLeadLine>>;
}>;

const NO_KEYS: ReadonlySet<string> = new Set();

const NO_CLAIMS: Claims = { claimedKeys: new Set(), linesByInsertion: new Map() };

type ClaimerParams = {
  readonly claimers: ReadonlyArray<TranscriptInsertion>;
  readonly window: LeadWindow;
};

type AtParams = {
  readonly insertion: TranscriptInsertion;
};

const atMsOf = ({ insertion }: AtParams): number => insertion.beforeMs ?? Number.POSITIVE_INFINITY;

const leadClaimerOf = ({ claimers, window }: ClaimerParams): TranscriptInsertion | null => {
  let best: TranscriptInsertion | null = null;
  for (const insertion of claimers) {
    const atMs = atMsOf({ insertion });
    const isInside =
      atMs >= window.startMs && (atMs < window.endMs || window.endMs === Number.POSITIVE_INFINITY);
    if (isInside && (best === null || atMs < atMsOf({ insertion: best }))) {
      best = insertion;
    }
  }
  return best;
};

export const claimedLeadLinesOf = ({ rows, insertions, shownKeys = NO_KEYS }: Params): Claims => {
  const claimers = insertions.filter(
    (insertion) => insertion.claimsLead !== undefined || insertion.claimsRecovery !== undefined,
  );
  if (claimers.length === 0) {
    return NO_CLAIMS;
  }
  const claimedKeys = new Set<string>();
  const linesByInsertion = new Map<string, ReadonlyArray<InsertionLeadLine>>();
  for (const window of leadWindowsOf({ rows })) {
    const owner = leadClaimerOf({ claimers, window });
    if (owner === null) {
      continue;
    }
    const claims = owner.claimsLead;
    const claimsRecovery = owner.claimsRecovery;
    const lastIndex = window.texts.length - 1;
    const lines = window.texts.filter((line, index) => {
      const isRecovery =
        claimsRecovery?.({
          text: line.text,
          atMs: line.atMs,
          prevAtMs: window.texts[index - 1]?.atMs ?? window.startMs,
          nextAtMs:
            window.texts.slice(index + 1).find((next) => next.atMs > line.atMs)?.atMs ??
            window.endMs,
        }) === true;
      if (isRecovery) {
        return true;
      }
      if (shownKeys.has(line.key)) {
        return false;
      }
      return index < lastIndex && claims?.({ text: line.text }) === true;
    });
    for (const line of lines) {
      claimedKeys.add(line.key);
    }
    if (lines.length > 0) {
      linesByInsertion.set(owner.key, [...(linesByInsertion.get(owner.key) ?? []), ...lines]);
    }
  }
  return { claimedKeys, linesByInsertion };
};
