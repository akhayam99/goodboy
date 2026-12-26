import { Suspense } from 'react';
import { Plus } from '@goodboy/ui/icons';
import { AnchoredPopover, Chip, ICON_SIZE, SkeletonRows, Tooltip } from '@goodboy/ui';
import type { Session, SessionExternalTaskProvider } from '@goodboy/types';
import { useLinkWorkPopover } from '../../hooks/useLinkWorkPopover';
import { LINK_TASK_LABEL } from '../../linkTaskCopy';
import { LazyLinkWorkPanel } from './LazyLinkWorkPanel';

type Props = {
  readonly session: Session;
  readonly initialSource?: SessionExternalTaskProvider;
};

export const LinkIssueAction = ({ session, initialSource }: Props) => {
  const { dropdown, query, source, openFresh, closeToTrigger } = useLinkWorkPopover({
    sessionId: session.id,
  });
  const shownSource = source ?? initialSource;

  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel={LINK_TASK_LABEL}
      className="overflow-hidden p-0"
      bodyClassName="max-h-80"
      trigger={
        <Tooltip
          content="Link an issue, an error or a thread to this session"
          shortcut="session.linkWork"
          isSuppressed={dropdown.open}
        >
          <Chip
            as="button"
            tone="neutral"
            kind="reference"
            ariaLabel={LINK_TASK_LABEL}
            hasPopup="dialog"
            expanded={dropdown.open}
            onClick={openFresh}
            icon={<Plus size={ICON_SIZE.row} aria-hidden />}
            label={LINK_TASK_LABEL}
          />
        </Tooltip>
      }
    >
      {dropdown.open ? (
        <Suspense fallback={<SkeletonRows label="Loading search" />}>
          <LazyLinkWorkPanel
            key={`${source ?? ''}:${query}`}
            initialQuery={query}
            {...(shownSource !== undefined ? { initialSource: shownSource } : {})}
            session={session}
            onLinked={closeToTrigger}
            onClose={closeToTrigger}
          />
        </Suspense>
      ) : null}
    </AnchoredPopover>
  );
};
