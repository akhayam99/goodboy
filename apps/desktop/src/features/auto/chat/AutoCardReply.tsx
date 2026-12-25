import type { InsertionReply } from '../../../shared/types/transcriptInsertion';
import { DecisionLine } from '../../decisions/decisionSurfaces';
import { approvedPlanLabelOf } from '../plan/approvedPlanReply';

type Props = {
  readonly reply: InsertionReply;
};

export const AutoCardReply = ({ reply }: Props) => (
  <div data-card-reply="">
    <DecisionLine
      id={`reply:${reply.key}`}
      kind="done"
      text={`You: ${approvedPlanLabelOf({ text: reply.text }) ?? reply.text}`}
    />
  </div>
);
