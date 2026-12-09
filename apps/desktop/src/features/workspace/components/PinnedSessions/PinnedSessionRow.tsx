import { PinnedRow, type StatusMarkSpec } from '@goodboy/ui';
import { brandId, type Session, type SessionId } from '@goodboy/types';
import { sessionPlace, useAppStore } from '../../../../store';
import { useSessionRowFacts } from '../../hooks/useSessionRowFacts';
import { switcherDotOf } from '../SessionsPopover/switcherDotOf';

type Props = {
  readonly session: Session;
  readonly isCurrent: boolean;
  readonly isGuest: boolean;
};

export const PinnedSessionRow = ({ session, isCurrent, isGuest }: Props) => {
  const navigate = useAppStore((state) => state.navigate);
  const { summary, node, mark, plainTitle } = useSessionRowFacts({ session });
  const dot = switcherDotOf({ id: session.id, info: summary.info });
  const shown: StatusMarkSpec = dot === null ? mark : { kind: 'dot', tone: dot };
  return (
    <PinnedRow
      id={`session-${session.id}`}
      title={plainTitle}
      mark={shown}
      {...(shown.kind !== 'empty' && { markLabel: node.label })}
      tooltip={plainTitle}
      isCurrent={isCurrent}
      isGuest={isGuest}
      onSelect={() =>
        navigate({ to: sessionPlace({ sessionId: brandId<SessionId>({ value: session.id }) }) })
      }
    />
  );
};
