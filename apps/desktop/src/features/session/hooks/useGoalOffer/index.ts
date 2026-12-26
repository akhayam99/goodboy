import { useMemo } from 'react';
import type { SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore, useSessionLoading, useSessionSlots } from '../../../../store';
import { linkedIssueSources } from '../../../../store/slices/issue-briefs/linkedIssueSources';
import { writeGoalFromWorkEvent } from '../../../../store/slices/issue-briefs/writeGoalFromWorkEvent';
import { flatGoalOf } from '../../flatGoalOf';
import { useGoalHint } from '../useGoalHint';

type Params = {
  readonly sessionId: SessionId;
};

export type GoalOffer = Readonly<{
  label: string;
  title: string;
  write: () => void;
  dismiss: () => void;
}>;

export const useGoalOffer = ({ sessionId }: Params): GoalOffer | null => {
  const hint = useGoalHint({ sessionId });
  const slots = useSessionSlots(sessionId);
  const loading = useSessionLoading(sessionId);
  const tasks = useAppStore((state) => state.sessionExternalTasks[sessionId] ?? EMPTY_ARRAY);
  const linked = useMemo(() => linkedIssueSources({ tasks }), [tasks]);
  const goal = slots.find((slot) => slot.key === 'goal');
  const isUnread = goal === undefined && loading.slots;
  const [first] = linked;
  if (
    first === undefined ||
    hint.isDismissed ||
    isUnread ||
    flatGoalOf({ text: goal?.value ?? '' }) !== ''
  ) {
    return null;
  }
  const identifiers = linked.map((source) => source.identifier);
  return {
    label:
      identifiers.length > 2
        ? `${first.identifier} and ${identifiers.length - 1} more`
        : identifiers.join(' and '),
    title: first.title,
    write: () => window.dispatchEvent(new CustomEvent(writeGoalFromWorkEvent({ sessionId }))),
    dismiss: hint.dismiss,
  };
};
