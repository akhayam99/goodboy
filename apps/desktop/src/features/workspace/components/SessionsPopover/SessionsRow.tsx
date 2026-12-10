import { Pin } from '@goodboy/ui/icons';
import {
  CountBadge,
  ICON_SIZE,
  SelectableRow,
  StatusMark,
  Tooltip,
  cn,
  usePaneDrag,
  type StatusMarkSpec,
} from '@goodboy/ui';
import { brandId, type Session, type SessionId } from '@goodboy/types';
import { NAMES } from '../../../../shared/utils/names';
import { openSessionBeside } from '../../../../shared/navigation/openSessionBeside';
import { needsYouText } from '../../../../shared/utils/needsYouText';
import { SessionRowTitle } from '../SessionRowTitle';
import { useSessionRowFacts } from '../../hooks/useSessionRowFacts';
import { useFleetPhrase } from '../../hooks/useFleetPhrase';
import { useSessionMoveCount } from '../../hooks/useSessionMoveCount';
import { switcherDotOf } from './switcherDotOf';

type Props = {
  readonly session: Session;
  readonly optionId: string;
  readonly project: string;
  readonly isActive: boolean;
  readonly isPinned: boolean;
  readonly onOpen: () => void;
  readonly onTogglePin: () => void;
};

export const SessionsRow = ({
  session,
  optionId,
  project,
  isActive,
  isPinned,
  onOpen,
  onTogglePin,
}: Props) => {
  const { summary, node, mark, keys, title, plainTitle } = useSessionRowFacts({ session });
  const drag = usePaneDrag();
  const sessionId = brandId<SessionId>({ value: session.id });
  const phrase = useFleetPhrase({ sessionId });
  const moveCount = useSessionMoveCount({ session, info: summary.info });
  const pinLabel = isPinned ? NAMES.unpin : NAMES.pin;
  const dot = switcherDotOf({ id: session.id, info: summary.info });
  const shown: StatusMarkSpec = dot === null ? mark : { kind: 'dot', tone: dot };
  return (
    <SelectableRow
      id={optionId}
      role="option"
      selected={isActive}
      ariaSelected={isActive}
      tabIndex={-1}
      onClickEvent={(event) => {
        if (event.altKey) {
          void openSessionBeside({ sessionId });
          return;
        }
        onOpen();
      }}
      onPointerDown={(event) => drag.start({ event, id: session.id, title: plainTitle })}
      className="h-8 items-center gap-tight px-3 text-ui"
    >
      <StatusMark mark={shown} {...(shown.kind !== 'empty' && { label: node.label })} />
      <SessionRowTitle keys={keys} title={title} className="flex-1" titleClassName="truncate" />
      {phrase === null ? null : (
        <span
          data-fleet-phrase=""
          className="max-w-48 shrink-0 truncate text-meta text-muted-foreground"
        >
          {phrase}
        </span>
      )}
      {phrase !== null || project === '' ? null : (
        <span className="max-w-32 shrink-0 truncate text-meta text-faint-foreground">
          {project}
        </span>
      )}
      <CountBadge
        count={moveCount}
        tone="warning"
        label={needsYouText({ count: moveCount, unit: 'items' })}
        testId="sessions-needs-you"
      />
      <Tooltip content={pinLabel} side="right">
        <span
          aria-hidden
          data-sessions-pin={isPinned ? 'on' : 'off'}
          onClick={(event) => {
            event.stopPropagation();
            onTogglePin();
          }}
          className={cn(
            'flex size-5 shrink-0 items-center justify-center rounded-sm hover:bg-hover hover:text-foreground',
            isPinned ? 'text-muted-foreground' : 'text-faint-foreground',
          )}
        >
          <Pin size={ICON_SIZE.row} aria-hidden />
        </span>
      </Tooltip>
    </SelectableRow>
  );
};
