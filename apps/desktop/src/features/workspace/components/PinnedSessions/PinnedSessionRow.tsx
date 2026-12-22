import { memo } from 'react';
import { PinnedRow, usePaneDrag, type StatusMarkSpec } from '@goodboy/ui';
import { brandId, type Session, type SessionId } from '@goodboy/types';
import { ObjectMenuTrigger } from '../../../actions/ObjectMenuTrigger';
import { sessionPlace, useAppStore } from '../../../../store';
import { openSessionBeside } from '../../../../shared/navigation/openSessionBeside';
import { selectStageSessionIds } from '../../../../shared/navigation/selectStageSessionIds';
import { selectStageTree } from '../../../../shared/navigation/selectStageTree';
import { stagePlaceOf } from '../../../../store/slices/shellStage/stagePlaceOf';
import { stagePlaceWordsOf } from '../../../../store/slices/shellStage/stagePlaceWordsOf';
import { useSessionRowFacts } from '../../hooks/useSessionRowFacts';
import { pinDrag } from '../../pinDrag/pinDrag';
import { switcherDotOf } from './switcherDotOf';

type Props = {
  readonly session: Session;
  readonly isCurrent: boolean;
  readonly kind: 'pinned' | 'open';
};

const PinnedSessionRowView = ({ session, isCurrent, kind }: Props) => {
  const navigate = useAppStore((state) => state.navigate);
  const drag = usePaneDrag();
  const tree = useAppStore((state) => selectStageTree({ state }));
  const isOnStage = useAppStore((state) =>
    selectStageSessionIds({ state }).includes(brandId<SessionId>({ value: session.id })),
  );
  const { summary, node, mark, plainTitle, keys } = useSessionRowFacts({ session });
  const keyText = keys.join(' ');
  const label = keyText === '' ? plainTitle : `${keyText} ${plainTitle}`;
  const dot = switcherDotOf({ id: session.id, info: summary.info });
  const shown: StatusMarkSpec = dot === null ? mark : { kind: 'dot', tone: dot };
  const sessionId = brandId<SessionId>({ value: session.id });
  const place = isOnStage ? stagePlaceOf({ tree, id: session.id }) : null;
  return (
    <ObjectMenuTrigger target={{ kind: 'session', sessionId }} anchorKey={`rail:${session.id}`}>
      {(menu) => (
        <PinnedRow
          id={`session-${session.id}`}
          title={
            keyText === '' ? (
              plainTitle
            ) : (
              <>
                <span data-session-row-keys="" className="text-code text-muted-foreground">
                  {keyText}
                </span>{' '}
                {plainTitle}
              </>
            )
          }
          mark={shown}
          {...(shown.kind !== 'empty' && { markLabel: node.label })}
          tooltip={label}
          {...(place !== null && { ariaLabel: `${label}, ${stagePlaceWordsOf({ place })}` })}
          isCurrent={isCurrent}
          kind={kind}
          isOnStage={isOnStage}
          place={place}
          menu={menu}
          onKeyDown={(event) => {
            if (pinDrag.key({ event })) {
              return;
            }
            if (event.key === 'Enter' && event.shiftKey && !event.repeat) {
              event.preventDefault();
              event.stopPropagation();
              pinDrag.lift({ sessionId, title: label, isPinned: kind === 'pinned' });
            }
          }}
          rowKey={session.id}
          onSelect={() => navigate({ to: sessionPlace({ sessionId }) })}
          onSelectBeside={() => void openSessionBeside({ sessionId })}
          onDragStart={(event) => {
            pinDrag.press({ event, sessionId, title: label, isPinned: kind === 'pinned' });
            drag.start({
              event,
              id: session.id,
              title: label,
              isYielded: pinDrag.isInSidebar,
              onFinish: pinDrag.cancel,
            });
          }}
        />
      )}
    </ObjectMenuTrigger>
  );
};

export const PinnedSessionRow = memo(PinnedSessionRowView);
