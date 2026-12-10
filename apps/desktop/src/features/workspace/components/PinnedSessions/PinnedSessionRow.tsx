import { PinnedRow, usePaneDrag, type StatusMarkSpec } from '@goodboy/ui';
import { brandId, type Session, type SessionId } from '@goodboy/types';
import { sessionPlace, useAppStore } from '../../../../store';
import { openSessionBeside } from '../../../../shared/navigation/openSessionBeside';
import { selectStageSessionIds } from '../../../../store/slices/shellStage/selectStageSessionIds';
import { selectStageTree } from '../../../../shared/navigation/selectStageTree';
import { stagePlaceOf } from '../../../../store/slices/shellStage/stagePlaceOf';
import { stagePlaceWordsOf } from '../../../../store/slices/shellStage/stagePlaceWordsOf';
import { useSessionRowFacts } from '../../hooks/useSessionRowFacts';
import { switcherDotOf } from '../SessionsPopover/switcherDotOf';

type Props = {
  readonly session: Session;
  readonly isCurrent: boolean;
  readonly isGuest: boolean;
};

export const PinnedSessionRow = ({ session, isCurrent, isGuest }: Props) => {
  const navigate = useAppStore((state) => state.navigate);
  const drag = usePaneDrag();
  const tree = useAppStore((state) => selectStageTree({ state }));
  const isOnStage = useAppStore((state) =>
    selectStageSessionIds({ state }).includes(brandId<SessionId>({ value: session.id })),
  );
  const { summary, node, mark, plainTitle } = useSessionRowFacts({ session });
  const dot = switcherDotOf({ id: session.id, info: summary.info });
  const shown: StatusMarkSpec = dot === null ? mark : { kind: 'dot', tone: dot };
  const sessionId = brandId<SessionId>({ value: session.id });
  const place = isOnStage ? stagePlaceOf({ tree, id: session.id }) : null;
  return (
    <PinnedRow
      id={`session-${session.id}`}
      title={plainTitle}
      mark={shown}
      {...(shown.kind !== 'empty' && { markLabel: node.label })}
      tooltip={plainTitle}
      {...(place !== null && { ariaLabel: `${plainTitle}, ${stagePlaceWordsOf({ place })}` })}
      isCurrent={isCurrent}
      isGuest={isGuest}
      isOnStage={isOnStage}
      place={place}
      onSelect={() => navigate({ to: sessionPlace({ sessionId }) })}
      onSelectBeside={() => void openSessionBeside({ sessionId })}
      onDragStart={(event) => drag.start({ event, id: session.id, title: plainTitle })}
    />
  );
};
