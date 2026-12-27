import { useState, type ReactNode } from 'react';
import {
  Button,
  cn,
  ListItemMotion,
  PANE_RHYTHM,
  ScrollFade,
  StatusDot,
  Tooltip,
  useListMotion,
} from '@goodboy/ui';
import type { Session, SessionId, SessionStage } from '@goodboy/types';
import { ARCHIVED_LANE, describeStageBucket } from '../../../../session/session-stage';
import {
  stateDescription,
  type StatePresentation,
} from '../../../../../shared/utils/statePresentation';
import { sentenceCase } from '../../../../../shared/utils/sentenceCase';
import { StageBoardCard } from '../StageBoardCard';
import { CardPlaceholder } from '../CardPlaceholder';
import { ArchiveRow } from './ArchiveRow';
import { DoneLaneMenu } from './DoneLaneMenu';
import type { BoardNavigation } from '../useBoardNavigation';
import { EMPTY_COPY } from './emptyCopy';

const LANE_WINDOW = 50;

const NONE_UNPLACED: ReadonlyMap<string, SessionStage> = new Map();

const ROW_BLEED = 'relative -left-3 w-[calc(100%+24px)]';

type BoardLaneSpec =
  { readonly kind: 'stage'; readonly stage: SessionStage } | { readonly kind: 'archived' };

type ColumnView = {
  readonly key: SessionStage | 'archived';
  readonly presentation: StatePresentation;
  readonly archived: boolean;
};

const viewFor = (spec: BoardLaneSpec): ColumnView => {
  if (spec.kind === 'archived') {
    return { key: 'archived', presentation: ARCHIVED_LANE, archived: true };
  }
  return {
    key: spec.stage,
    presentation: describeStageBucket({ stage: spec.stage }),
    archived: false,
  };
};

type ColumnSelection = {
  readonly isSelected: (id: SessionId) => boolean;
  readonly getSelectedIds: () => ReadonlyArray<SessionId>;
  readonly onItemClick: (id: SessionId, event: ModifierEvent) => void;
  readonly onToggle: (id: SessionId, event: { readonly shiftKey: boolean }) => void;
};

type CardHover = {
  readonly sessionId: SessionId;
  readonly anchor: HTMLElement;
};

type ModifierEvent = {
  readonly shiftKey: boolean;
  readonly metaKey: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
};

type StageColumnProps = {
  readonly spec: BoardLaneSpec;
  readonly sessions: ReadonlyArray<Session>;
  readonly unplaced?: ReadonlyMap<string, SessionStage>;
  readonly action?: ReactNode;
  readonly lead?: ReactNode;
  readonly leadCount?: number;
  readonly nav: BoardNavigation;
  readonly selection: ColumnSelection;
  readonly onClearSelection: () => void;
  readonly onRestore: (session: Session) => Promise<void>;
  readonly isLoading?: boolean;
  readonly motionResetKey?: string | null;
  readonly travelerIds?: ReadonlySet<string>;
  readonly onCardEnter?: (target: CardHover) => void;
  readonly onCardLeave?: () => void;
};

export const StageColumn = ({
  spec,
  sessions,
  unplaced = NONE_UNPLACED,
  action,
  lead = null,
  leadCount = 0,
  nav,
  selection,
  onClearSelection,
  onRestore,
  isLoading = false,
  motionResetKey = '',
  travelerIds,
  onCardEnter,
  onCardLeave,
}: StageColumnProps) => {
  const view = viewFor(spec);
  const count = sessions.length + leadCount;
  const isEmpty = count === 0;
  const placed = sessions.filter((session) => !unplaced.has(session.id));
  const isReading = placed.length < sessions.length;
  const { isSelected } = selection;
  const [isWindowOpen, setIsWindowOpen] = useState(false);
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);
  const isFinished = view.key === 'done' || view.key === 'archived';
  const isCollapsed = view.archived && !isArchiveOpen;
  const hiddenCount = isFinished && !isWindowOpen ? Math.max(0, sessions.length - LANE_WINDOW) : 0;
  const drawn = isCollapsed ? [] : hiddenCount === 0 ? sessions : sessions.slice(0, LANE_WINDOW);
  const motion = useListMotion({
    items: drawn.map((session) => ({ key: session.id, value: session })),
    resetKey: motionResetKey,
    silentKeys: travelerIds,
  });

  if (view.archived && isEmpty && !isLoading) {
    return null;
  }

  return (
    <div
      role="group"
      aria-label={view.presentation.label}
      aria-busy={isLoading || isReading}
      data-lane={view.key}
      className={cn(
        'flex max-h-full min-h-0 w-full min-w-0 flex-col self-start',
        PANE_RHYTHM.board.lane,
        isCollapsed && 'flex-none',
      )}
    >
      {view.archived ? (
        <div className={ROW_BLEED}>
          <ArchiveRow
            count={isLoading ? null : count}
            isOpen={isArchiveOpen}
            onToggle={() => setIsArchiveOpen((isOpen) => !isOpen)}
          />
        </div>
      ) : (
        <div className="flex min-h-6 shrink-0 flex-wrap items-center justify-between gap-x-2">
          <Tooltip content={stateDescription({ presentation: view.presentation })}>
            <span className="flex shrink-0 items-center gap-2">
              <StatusDot tone={view.presentation.tone} size="sm" />
              <span
                className={cn(
                  'text-ui text-strong',
                  isEmpty ? 'text-muted-foreground' : 'text-foreground',
                )}
              >
                {sentenceCase({ text: view.presentation.label })}
              </span>
              {!isEmpty && !isReading && (
                <span className="text-meta tabular-nums text-faint-foreground">{count}</span>
              )}
            </span>
          </Tooltip>
          {action === undefined ? null : <div className="flex min-w-0 justify-end">{action}</div>}
          {view.key === 'done' && placed.length > 0 && (
            <div className="flex translate-x-2">
              <DoneLaneMenu sessions={placed} />
            </div>
          )}
        </div>
      )}

      {isEmpty && view.key !== 'archived' && (
        <p data-slot="lane-empty" className="text-meta text-faint-foreground">
          {EMPTY_COPY[view.key].title}
        </p>
      )}

      {!isEmpty && !isCollapsed && (
        <ScrollFade
          orientation="vertical"
          className={cn('min-h-0 flex-initial', isFinished && ROW_BLEED)}
        >
          <div
            className={cn(
              'flex flex-col',
              !isFinished && PANE_RHYTHM.board.cardGap,
              view.key !== 'done' && 'group-data-[selecting=true]/select-list:pb-24',
            )}
          >
            {lead}
            {motion.map((entry) => (
              <ListItemMotion key={entry.key} phase={entry.phase}>
                {unplaced.has(entry.value.id) ? (
                  <CardPlaceholder
                    session={entry.value}
                    density={isFinished ? 'row' : 'card'}
                    lane={unplaced.get(entry.value.id) ?? 'building'}
                  />
                ) : (
                  <StageBoardCard
                    session={entry.value}
                    nav={nav}
                    archived={view.archived}
                    density={isFinished ? 'row' : 'card'}
                    selected={isSelected(entry.value.id as SessionId)}
                    onModifierClick={selection.onItemClick}
                    getSelectedIds={selection.getSelectedIds}
                    onClearSelection={onClearSelection}
                    onRestore={onRestore}
                    onHoverEnter={onCardEnter}
                    onHoverLeave={onCardLeave}
                  />
                )}
              </ListItemMotion>
            ))}
            {hiddenCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="self-start"
                onClick={() => setIsWindowOpen(true)}
              >
                {`Show ${hiddenCount} more`}
              </Button>
            )}
          </div>
        </ScrollFade>
      )}
    </div>
  );
};
