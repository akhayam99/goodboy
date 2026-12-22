import type { VoiceTurnItem } from '@goodboy/types';
import type { Plan } from '../../../features/commands/plan';

type Params = {
  readonly plan: Plan | null;
  readonly items: ReadonlyArray<VoiceTurnItem>;
};

export const failureReasonsOf = ({ plan, items }: Params): ReadonlyArray<string> => {
  const stepReasons = (plan?.steps ?? []).flatMap((step) =>
    step.status === 'failed' || step.status === 'skipped'
      ? [`${step.commandId} ${step.status}: ${step.reason ?? 'no reason'}`]
      : [],
  );
  const endReasons = items.flatMap((item) => (item.kind === 'end' ? [`end: ${item.text}`] : []));
  return [...stepReasons, ...endReasons];
};
