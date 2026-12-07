import type {
  InsertionLeadLine,
  TranscriptInsertion,
} from '../../../../shared/types/transcriptInsertion';
import type { ConversationRow } from '../../utils/conversationRows';

type Params = {
  readonly rows: ReadonlyArray<ConversationRow>;
  readonly insertions: ReadonlyArray<TranscriptInsertion>;
};

type Claims = Readonly<{
  claimedKeys: ReadonlySet<string>;
  linesByInsertion: ReadonlyMap<string, ReadonlyArray<InsertionLeadLine>>;
}>;

type Window = Readonly<{
  startMs: number;
  endMs: number;
  texts: ReadonlyArray<InsertionLeadLine>;
}>;

type RowParams = {
  readonly row: ConversationRow;
};

const NO_CLAIMS: Claims = { claimedKeys: new Set(), linesByInsertion: new Map() };

const humanAtMsOf = ({ row }: RowParams): number | null => {
  if (row.kind !== 'item') {
    return null;
  }
  const item = row.item;
  if (item.kind === 'handoff') {
    return Date.parse(item.at);
  }
  return item.kind === 'user_text' && item.isOperatorEcho !== true ? Date.parse(item.at) : null;
};

const windowsOf = ({ rows }: Pick<Params, 'rows'>): ReadonlyArray<Window> => {
  const windows: Array<Window> = [];
  let startMs = Number.NEGATIVE_INFINITY;
  let texts: Array<InsertionLeadLine> = [];
  for (const row of rows) {
    const humanAtMs = humanAtMsOf({ row });
    if (humanAtMs !== null) {
      windows.push({ startMs, endMs: humanAtMs, texts });
      startMs = humanAtMs;
      texts = [];
      continue;
    }
    if (row.kind === 'item' && row.item.kind === 'assistant_text') {
      texts.push({ key: row.key, text: row.item.text });
    }
  }
  windows.push({ startMs, endMs: Number.POSITIVE_INFINITY, texts });
  return windows;
};

type ClaimerParams = {
  readonly claimers: ReadonlyArray<TranscriptInsertion>;
  readonly window: Window;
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

export const claimedLeadLinesOf = ({ rows, insertions }: Params): Claims => {
  const claimers = insertions.filter((insertion) => insertion.claimsLead !== undefined);
  if (claimers.length === 0) {
    return NO_CLAIMS;
  }
  const claimedKeys = new Set<string>();
  const linesByInsertion = new Map<string, ReadonlyArray<InsertionLeadLine>>();
  for (const window of windowsOf({ rows })) {
    const owner = leadClaimerOf({ claimers, window });
    const claims = owner?.claimsLead;
    if (owner === null || claims === undefined) {
      continue;
    }
    const lines = window.texts.slice(0, -1).filter((line) => claims({ text: line.text }));
    for (const line of lines) {
      claimedKeys.add(line.key);
    }
    if (lines.length > 0) {
      linesByInsertion.set(owner.key, [...(linesByInsertion.get(owner.key) ?? []), ...lines]);
    }
  }
  return { claimedKeys, linesByInsertion };
};
