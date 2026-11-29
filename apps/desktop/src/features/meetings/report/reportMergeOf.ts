import { offsetLabelOf } from '../transcriptOf';
import type { ReportAction, ReportOutput } from './reportTypes';

export type ReportPart = Readonly<{
  startMs: number;
  output: ReportOutput;
}>;

type Params = {
  readonly parts: ReadonlyArray<ReportPart>;
};

export const reportMergeOf = ({ parts }: Params): ReportOutput => {
  const [only] = parts;
  if (parts.length === 1 && only !== undefined) {
    return only.output;
  }
  const seenDecisions = new Set<string>();
  const decisions: Array<string> = [];
  const seenActions = new Set<string>();
  const actions: Array<ReportAction> = [];
  for (const part of parts) {
    for (const decision of part.output.decisions) {
      const key = decision.toLowerCase();
      if (!seenDecisions.has(key)) {
        seenDecisions.add(key);
        decisions.push(decision);
      }
    }
    for (const action of part.output.actions) {
      const key = action.text.toLowerCase();
      if (!seenActions.has(key)) {
        seenActions.add(key);
        actions.push(action);
      }
    }
  }
  return {
    summary: parts
      .map((part) => `From ${offsetLabelOf({ ms: part.startMs })}: ${part.output.summary}`)
      .join('\n\n'),
    decisions,
    actions,
  };
};
