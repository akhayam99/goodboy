import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { Session, SessionExternalTask } from '@goodboy/types';
import { InlineMarkdown, cn } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { captureLocation } from '../../../../store/slices/navigation/captureLocation';
import { sessionPlace } from '../../../../store/slices/navigation/place';
import { TitleField } from '../../../../shared/components/TitleField';
import { sessionRowTitle } from '../../../../shared/utils/sessionTitle';
import { useSessionTitleRename } from '../../hooks/useSessionTitleRename';
import { overviewTitleHost } from '../../overviewTitleHost';
import { useRenameRequest } from '../../../../shared/hooks/useRenameRequest';
import { SESSION_HEADER_ANCHOR, sessionObjectKey } from '../../../actions/kinds/session';

const NO_TASKS: ReadonlyArray<SessionExternalTask> = [];

const TITLE_LINE = 'relative inline-flex max-w-full min-w-0 items-baseline gap-tight';

const TRAIL_LINE = 'text-meta text-muted-foreground hover:text-foreground';

type Props = {
  readonly session: Session;
  readonly isTrail?: boolean;
};

export const OverviewTitle = ({ session, isTrail = false }: Props) => {
  const sessionId = session.id;
  const tasks = useAppStore((state) => state.sessionExternalTasks[sessionId] ?? NO_TASKS);
  const upTo = useAppStore((state) => state.upTo);
  const isOnOverview = useAppStore((state) => {
    const { place } = captureLocation({ state });
    return (
      place.at === 'session' &&
      place.sessionId === sessionId &&
      place.view.lens === null &&
      place.view.target === null &&
      place.view.agentId === null
    );
  });
  const rowTitle = sessionRowTitle({ session, tasks });
  const { keys, title } = rowTitle;
  const rename = useSessionTitleRename({ sessionId, goal: session.goal, ...rowTitle });
  const canRename = session.archivedAt == null;
  const renameKeys = canRename ? 'F2' : undefined;
  const titleRef = useRef<HTMLButtonElement>(null);
  const shouldRefocus = useRef(false);
  const startRef = useRef(rename.start);
  startRef.current = rename.start;
  const keyLead =
    keys.length === 0 ? null : (
      <span data-session-key="" className="shrink-0 font-mono text-muted-foreground">
        {keys.join(' ')}
      </span>
    );

  useEffect(() => {
    if (!canRename) {
      return;
    }
    return overviewTitleHost.attach({ sessionId, start: () => startRef.current() });
  }, [canRename, sessionId]);

  useRenameRequest({
    objectKey: sessionObjectKey({ sessionId }),
    anchorKeys: canRename ? [SESSION_HEADER_ANCHOR, null, `sidebar:${sessionId}`] : [],
    onRename: rename.start,
  });

  useEffect(() => {
    if (rename.editing) {
      return;
    }
    if (!shouldRefocus.current) {
      return;
    }
    shouldRefocus.current = false;
    titleRef.current?.focus();
  }, [rename.editing]);

  if (rename.editing) {
    return (
      <TitleField
        density={isTrail ? 'row' : 'title'}
        ariaLabel="Session title"
        draft={rename.draft}
        maxLength={rename.maxLength}
        used={rename.used}
        limit={rename.limit}
        error={rename.error}
        canRetry={rename.canRetry}
        isPending={rename.isPending}
        onRetry={() => void rename.commit()}
        lead={keyLead}
        onDraftChange={rename.setDraft}
        onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
          shouldRefocus.current = true;
          rename.onKeyDown(event);
        }}
        onBlur={() => {
          shouldRefocus.current = false;
          rename.onBlur();
        }}
      />
    );
  }

  const text = (
    <>
      {keyLead}
      <InlineMarkdown text={title} className="min-w-0 truncate" />
    </>
  );

  return (
    <button
      ref={titleRef}
      type="button"
      data-testid="overview-title"
      data-session-back={isTrail ? '' : undefined}
      aria-keyshortcuts={renameKeys}
      onClick={() => {
        if (!isOnOverview) {
          upTo({ to: sessionPlace({ sessionId }) });
          return;
        }
        if (canRename) {
          rename.start();
        }
      }}
      onKeyDown={(event) => {
        if (event.key !== 'F2' || !canRename) {
          return;
        }
        event.preventDefault();
        rename.start();
      }}
      className={cn(
        TITLE_LINE,
        'group/title text-left focus-visible:outline-none',
        isTrail && TRAIL_LINE,
      )}
    >
      {text}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 rounded-full group-hover/title:bg-border-soft group-focus-visible/title:bg-focus-ring"
      />
    </button>
  );
};
