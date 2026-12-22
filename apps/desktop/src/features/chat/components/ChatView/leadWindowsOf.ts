import type { InsertionLeadLine } from '../../../../shared/types/transcriptInsertion';
import type { ConversationRow } from '../../utils/conversationRows';

type Params = {
  readonly rows: ReadonlyArray<ConversationRow>;
};

export type LeadWindow = Readonly<{
  startMs: number;
  endMs: number;
  texts: ReadonlyArray<InsertionLeadLine>;
}>;

type RowParams = {
  readonly row: ConversationRow;
};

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

export const leadWindowsOf = ({ rows }: Params): ReadonlyArray<LeadWindow> => {
  const windows: Array<LeadWindow> = [];
  let startMs = Number.NEGATIVE_INFINITY;
  let texts: Array<InsertionLeadLine> = [];
  let anchorMs = startMs;
  for (const row of rows) {
    const humanAtMs = humanAtMsOf({ row });
    if (humanAtMs !== null) {
      windows.push({ startMs, endMs: humanAtMs, texts });
      startMs = humanAtMs;
      anchorMs = humanAtMs;
      texts = [];
      continue;
    }
    if (row.kind === 'item' && row.item.kind === 'auto_delivery') {
      anchorMs = Date.parse(row.item.at);
      continue;
    }
    if (row.kind === 'item' && row.item.kind === 'assistant_text') {
      texts.push({ key: row.key, text: row.item.text, atMs: anchorMs });
    }
  }
  windows.push({ startMs, endMs: Number.POSITIVE_INFINITY, texts });
  return windows;
};
