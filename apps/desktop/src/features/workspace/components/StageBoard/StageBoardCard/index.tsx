import { memo, useId } from 'react';
import { cn, InlineMarkdown, isKeyboardFocus } from '@goodboy/ui';
import type { Session, SessionId } from '@goodboy/types';
import { FOCUS_RING } from '@goodboy/ui';
import { CardQuickActions } from './CardQuickActions';
import { useCardPaneDrag } from './useCardPaneDrag';
import { useCardHover, type CardHover } from './useCardHover';
import {
  boardCardShell,
  type BoardCardDensity,
} from '../../../../../shared/components/BoardCard/boardCardShell';
import type { BoardNavigation } from '../useBoardNavigation';
import { useObjectMenuTrigger } from '../../../../actions/useObjectMenuTrigger';
import { useRenameRequest } from '../../../../../shared/hooks/useRenameRequest';
import { useSelectRequest } from '../../../../actions/useSelectRequest';
import { useSessionRowFacts } from '../../../hooks/useSessionRowFacts';
import { sessionObjectKey } from '../../../../actions/kinds/session';
import { sessionSelectionTarget } from '../../../../actions/sessionSelectionTarget';
import { useSessionTitleRename } from '../../../../session/hooks/useSessionTitleRename';
import { CardRenameField } from './CardRenameField';
import { BoardCardLines } from '../../../../../shared/components/BoardCard/BoardCardLines';
import { BOARD_CARD_TITLE_CLASS } from '../../../../../shared/components/BoardCard/boardCardTitleClass';
import { CardMetaLine } from '../../../../../shared/components/BoardCard/CardMetaLine';
import { CardNowLine } from '../../../../../shared/components/BoardCard/CardNowLine';
import { CardNowWords } from '../../../../../shared/components/BoardCard/CardNowWords';
import { SessionSignal } from '../SessionSignal';
import { CardWorkers } from '../CardWorkers';
import { CardFactsLine } from '../CardFactsLine';
import { CardRequestsButton } from '../CardRequestsButton';
import { useCardFacts } from '../useCardFacts';
import { useCardStory } from '../useCardStory';

type CardSelectionEvent = Pick<MouseEvent, 'shiftKey' | 'metaKey' | 'ctrlKey' | 'altKey'>;

type StageBoardCardProps = {
  readonly session: Session;
  readonly nav: BoardNavigation;
  readonly archived?: boolean;
  readonly selected?: boolean;
  readonly density?: BoardCardDensity;
  readonly getSelectedIds?: () => ReadonlyArray<SessionId>;
  readonly onClearSelection?: () => void;
  readonly onModifierClick?: (id: SessionId, event: CardSelectionEvent) => void;
  readonly onRestore?: (session: Session) => Promise<void>;
  readonly onHoverEnter?: (target: CardHover) => void;
  readonly onHoverLeave?: () => void;
};

const NO_SELECTION: ReadonlyArray<SessionId> = [];
const noSelectedIds = (): ReadonlyArray<SessionId> => NO_SELECTION;

const TITLE_CLASS: Record<BoardCardDensity, string> = {
  card: BOARD_CARD_TITLE_CLASS,
  row: 'line-clamp-1 break-all text-ui',
};

export const StageBoardCard = memo(function StageBoardCard({
  session,
  nav,
  archived,
  selected,
  density = 'card',
  getSelectedIds = noSelectedIds,
  onClearSelection,
  onModifierClick,
  onRestore,
  onHoverEnter,
  onHoverLeave,
}: StageBoardCardProps) {
  const id = session.id as SessionId;
  const stateWordId = useId();
  const isArchived = archived === true;
  const isRow = density === 'row';
  const { summary, node, rowTitle, keys, title, plainTitle } = useSessionRowFacts({
    session,
    isArchived,
  });
  const paneDragStart = useCardPaneDrag({ id, title: plainTitle, isArchived });
  const { projects, requests, line, providers } = useCardStory({
    session,
    info: summary.info,
    isArchived,
    nav,
  });
  const facts = useCardFacts({
    sessionId: id,
    isShown: !isRow,
    isFailureSaid: line?.isAboutChecks === true,
  });
  const isHappening = line !== null && line.tone !== null;
  const anchorKey = `board:${id}`;
  const rename = useSessionTitleRename({ sessionId: id, goal: session.goal, ...rowTitle });
  useRenameRequest({
    objectKey: sessionObjectKey({ sessionId: id }),
    anchorKeys: [anchorKey],
    onRename: rename.start,
  });
  useSelectRequest({
    objectKey: sessionObjectKey({ sessionId: id }),
    anchorKey,
    onSelect: () =>
      onModifierClick?.(id, { shiftKey: false, metaKey: false, ctrlKey: false, altKey: true }),
  });
  const menu = useObjectMenuTrigger({
    target: { kind: 'session', sessionId: id },
    anchorKey,
    viewing: { kind: 'selection', id },
    onBeforeOpen: () =>
      sessionSelectionTarget({
        sessionId: id,
        selectedIds: getSelectedIds(),
        clearSelection: () => onClearSelection?.(),
      }),
  });
  const requestsNode =
    requests === null ? null : (
      <CardRequestsButton requests={requests} onOpen={() => nav.openPullRequest(session)} />
    );

  const selectFromEvent = (event: CardSelectionEvent): boolean => {
    if (onModifierClick && (event.shiftKey || event.metaKey || event.ctrlKey || event.altKey)) {
      onModifierClick(id, event);
      return true;
    }
    return false;
  };

  const { enterCard, leaveCard, resumeCard } = useCardHover({
    sessionId: id,
    onHoverEnter,
    onHoverLeave,
  });

  const titleNode = rename.editing ? (
    <CardRenameField rename={rename} keys={keys} />
  ) : (
    <button
      type="button"
      aria-pressed={selected === true}
      aria-describedby={stateWordId}
      aria-keyshortcuts="Alt+Enter Shift+Enter Shift+F10"
      onFocus={(event) => {
        if (!isKeyboardFocus({ target: event.currentTarget })) {
          return;
        }
        enterCard({
          anchor: event.currentTarget.closest('article') ?? event.currentTarget,
        });
      }}
      onBlur={leaveCard}
      onKeyDown={(event) => {
        menu.onKeyDown(event);
        if (event.key !== 'Enter' && event.key !== ' ') {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        if ((event.altKey || (event.shiftKey && event.key === 'Enter')) && selectFromEvent(event)) {
          return;
        }
        nav.selectCard(session);
      }}
      className={cn('min-w-0 cursor-pointer self-start rounded-sm text-left', FOCUS_RING)}
    >
      <InlineMarkdown text={title} className={TITLE_CLASS[density]} />
    </button>
  );

  const actionNode = (
    <CardQuickActions
      session={session}
      sessionId={id}
      isArchived={isArchived}
      action={line?.side ?? null}
      onRestore={onRestore}
      onPointerEnter={leaveCard}
      onPointerLeave={resumeCard}
    />
  );

  return (
    <article
      data-archived={archived || undefined}
      data-select-id={id}
      data-density={density}
      onContextMenu={menu.onContextMenu}
      onPointerDown={paneDragStart}
      onMouseEnter={({ currentTarget }) => enterCard({ anchor: currentTarget })}
      onMouseLeave={leaveCard}
      onClick={(event) => {
        if (selectFromEvent(event)) {
          return;
        }
        nav.selectCard(session);
      }}
      className={cn(
        'group/session-card flex shrink-0 cursor-pointer text-left select-none [content-visibility:auto]',
        isRow ? 'min-h-8 items-center gap-2 px-3' : 'flex-col gap-tight p-default',
        boardCardShell({ density, isSelected: selected === true }),
      )}
    >
      <span id={stateWordId} className="sr-only">
        {node.label}
      </span>
      {isRow ? (
        <>
          <span className="flex min-w-0 flex-1">{titleNode}</span>
          {requestsNode === null ? null : (
            <span
              data-slot="card-meta"
              className="shrink-0 text-meta tabular-nums text-faint-foreground"
            >
              {requestsNode}
            </span>
          )}
          {isArchived ? actionNode : null}
        </>
      ) : (
        <BoardCardLines
          title={titleNode}
          meta={
            <CardMetaLine
              projects={projects}
              requests={requestsNode}
              age={isHappening ? '' : summary.age}
            />
          }
          facts={<CardFactsLine facts={facts} />}
          now={
            line === null ? null : (
              <CardNowLine
                tone={line.tone}
                isLive={line.isLive}
                lead={line.isLive ? <CardWorkers providers={providers} /> : null}
                side={line.side === null ? null : actionNode}
              >
                {line.press === null ? (
                  <CardNowWords words={line.words} isLive={line.isLive} />
                ) : (
                  <SessionSignal label={line.words} onPress={line.press.onClick}>
                    <CardNowWords words={line.words} />
                  </SessionSignal>
                )}
              </CardNowLine>
            )
          }
        />
      )}
    </article>
  );
});
