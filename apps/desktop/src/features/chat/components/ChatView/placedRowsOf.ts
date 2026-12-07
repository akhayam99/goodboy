import type {
  InsertionLeadLine,
  InsertionReply,
  TranscriptInsertion,
} from '../../../../shared/types/transcriptInsertion';
import type { ConversationRow } from '../../utils/conversationRows';
import { claimedLeadLinesOf } from './claimedLeadLinesOf';
import { claimedRepliesOf } from './claimedRepliesOf';
import { rowsByDeliveryOf } from './rowsByDeliveryOf';

type Params = {
  readonly rows: ReadonlyArray<ConversationRow>;
  readonly insertions: ReadonlyArray<TranscriptInsertion>;
};

export type PlacedInsertion = TranscriptInsertion & {
  readonly replies: ReadonlyArray<InsertionReply>;
  readonly leadLines: ReadonlyArray<InsertionLeadLine>;
};

type Placed = Readonly<{
  rows: ReadonlyArray<ConversationRow>;
  insertions: ReadonlyArray<PlacedInsertion>;
}>;

const NO_REPLIES: ReadonlyArray<InsertionReply> = [];
const NO_LEAD_LINES: ReadonlyArray<InsertionLeadLine> = [];

export const placedRowsOf = ({ rows, insertions }: Params): Placed => {
  const delivered = rowsByDeliveryOf({ rows, insertions });
  const claims = claimedRepliesOf({ rows: delivered, insertions });
  const lead = claimedLeadLinesOf({ rows: delivered, insertions });
  return {
    rows: delivered.filter(
      (row) => !claims.claimedKeys.has(row.key) && !lead.claimedKeys.has(row.key),
    ),
    insertions: insertions.map((insertion) => ({
      ...insertion,
      replies: claims.repliesByInsertion.get(insertion.key) ?? NO_REPLIES,
      leadLines: lead.linesByInsertion.get(insertion.key) ?? NO_LEAD_LINES,
    })),
  };
};
