import type { AgentId } from '@goodboy/types';
import { leadWaitLinesOf } from '../../../auto/leadWaitLinesOf';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { joinFacts } from '../../../../shared/utils/joinFacts';
import { NAMES } from '../../../../shared/utils/names';
import type { BoardLead } from '../../central/board/boardTypes';

export type LeadWait = Readonly<{
  id: string;
  rootAgentId: AgentId;
  title: string;
  meta: string;
}>;

type Params = {
  readonly leads: ReadonlyArray<BoardLead>;
  readonly views: ReadonlyArray<AutoTreeView>;
  readonly toldAgentIds: ReadonlySet<string>;
};

const WAITS = 'The Lead waits for you';

export const leadWaitsOf = ({ leads, views, toldAgentIds }: Params): ReadonlyArray<LeadWait> =>
  views.flatMap((view): ReadonlyArray<LeadWait> => {
    const rootAgentId = view.tree.rootAgentId;
    const lead = leads.find((candidate) => candidate.id === rootAgentId);
    if (lead === undefined || !lead.isBlocked) {
      return [];
    }
    const lines = leadWaitLinesOf({ view, isPausedAtLimit: lead.isPausedAtLimit });
    if (lines.length > 0) {
      return lines.map((line) => ({
        id: line.id,
        rootAgentId,
        title: line.title,
        meta: joinFacts({ facts: [NAMES.lead, line.subject] }),
      }));
    }
    const isTold = [rootAgentId, ...view.delegations.map((entry) => entry.childAgentId)].some(
      (id) => toldAgentIds.has(id),
    );
    return isTold
      ? []
      : [
          {
            id: `lead:${rootAgentId}`,
            rootAgentId,
            title: WAITS,
            meta: joinFacts({ facts: [NAMES.lead, lead.word] }),
          },
        ];
  });
