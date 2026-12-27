import { Button, ICON_SIZE, Notice, Skeleton, FOCUS_RING, cn } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { useAppStore, useSessionLoading, useSessionSlots } from '../../../../store';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { sessionTitle } from '../../../../shared/utils/sessionTitle';
import { useGoalHint } from '../../hooks/useGoalHint';
import { useGoalOffer } from '../../hooks/useGoalOffer';
import { flatGoalOf } from '../../flatGoalOf';
import { useGoalFromWork } from '../../hooks/useGoalFromWork';
import { GoalFromWorkCard } from './GoalFromWorkCard';
import { GoalLine } from './GoalLine';
import { isGoalRepeated } from './isGoalRepeated';

type Props = {
  readonly session: Session;
  readonly isUnderStanding: boolean;
};

const ROW = cn(
  'flex min-w-0 items-center gap-tight rounded-md text-left motion-safe:transition-colors hover:bg-hover',
  FOCUS_RING,
);

export const GoalTeaser = ({ session, isUnderStanding }: Props) => {
  const sessionId = session.id;
  const hint = useGoalHint({ sessionId });
  const offer = useGoalOffer({ sessionId });
  const proposal = useGoalFromWork({ session });
  const slots = useSessionSlots(sessionId);
  const loading = useSessionLoading(sessionId);
  const openContextDrawer = useAppStore((state) => state.openContextDrawer);
  const goalSlot = slots.find((slot) => slot.key === 'goal');
  const value = goalSlot?.value ?? '';

  if (goalSlot === undefined && loading.slots) {
    return (
      <div role="status" aria-label="Loading goal" className="flex h-5 items-center">
        <Skeleton className="h-3 w-3/5" />
      </div>
    );
  }

  const text = flatGoalOf({ text: value });
  const isEmpty = text === '';
  const open = () => openContextDrawer({ sessionId, section: 'goal' });

  if (proposal.isReading) {
    return (
      <span role="status" className="text-meta text-shimmer">
        Reading {proposal.readingCount} {proposal.readingCount === 1 ? 'issue' : 'issues'}
      </span>
    );
  }
  if (proposal.error !== null) {
    return (
      <Notice
        role="alert"
        placement="inline"
        tone="danger"
        title="Couldn't read linked work"
        body={proposal.error}
        actions={
          <Button size="sm" variant="secondary" onClick={() => void proposal.write()}>
            Retry
          </Button>
        }
      />
    );
  }
  if (proposal.sources !== null) {
    return (
      <GoalFromWorkCard
        session={session}
        sources={proposal.sources}
        linkedCount={proposal.linked.length}
        entry={proposal.entry}
        onRetry={() => void proposal.write()}
        onDismiss={() => {
          hint.dismiss();
          proposal.dismiss();
        }}
        onUsed={() => {
          hint.dismiss();
          proposal.dismiss();
        }}
      />
    );
  }
  if (isEmpty && offer !== null) {
    return null;
  }
  if (isEmpty) {
    return (
      <button type="button" onClick={open} className={`${ROW} self-start py-0.5`}>
        <CONCEPT_ICONS.goal size={ICON_SIZE.row} aria-hidden className="text-muted-foreground" />
        <span className="text-meta text-muted-foreground">Add a goal</span>
      </button>
    );
  }

  const title = flatGoalOf({ text: sessionTitle({ session }) });
  if (text === title) {
    return null;
  }

  if (isUnderStanding) {
    return <GoalLine text={text} />;
  }

  if (isGoalRepeated({ goal: text, said: [title] })) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={open}
      aria-label={`Goal: ${text}`}
      data-overview-goal=""
      className={`${ROW} py-0.5`}
    >
      <span className="line-clamp-3 min-w-0 flex-1 text-body text-foreground">{text}</span>
    </button>
  );
};
