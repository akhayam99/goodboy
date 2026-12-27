import type { AgentId, OpenQuestion } from '@goodboy/types';
import { questionParts } from '../../context/questionParts';
import type { WorkEntry } from './workTypes';

type Params = {
  readonly entry: Pick<WorkEntry, 'rows' | 'state' | 'isLeadAsking'>;
  readonly leadId: AgentId;
  readonly questionByAgentId: ReadonlyMap<AgentId, OpenQuestion>;
};

export const entryQuestionOf = ({ entry, leadId, questionByAgentId }: Params): string | null => {
  if (entry.state !== 'needsYou') {
    return null;
  }
  const askers = [
    ...(entry.isLeadAsking ? [leadId] : []),
    ...entry.rows.flatMap(({ row }) => row.agentId ?? []),
  ];
  const question = askers.flatMap((id) => questionByAgentId.get(id) ?? [])[0];
  if (question !== undefined) {
    return questionParts({ text: question.text }).title;
  }
  const waiting = entry.rows.find(({ row }) => row.stateKey === 'needs_approval');
  return waiting === undefined
    ? null
    : `${waiting.row.noun} ${waiting.row.number} waits for your permission.`;
};
