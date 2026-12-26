import { Suspense, useCallback, useState, type ComponentProps } from 'react';
import { Plus } from '@goodboy/ui/icons';
import { AnchoredPopover, Button, ICON_SIZE, SkeletonRows, Tooltip } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { useIsOnOverview } from '../../hooks/useIsOnOverview';
import { useLinkedWork } from '../../hooks/useLinkedWork';
import { useLinkWorkPopover } from '../../hooks/useLinkWorkPopover';
import { useTaskDrag } from '../../hooks/useTaskDrag';
import { LINK_TASK_LABEL } from '../../linkTaskCopy';
import { LazyLinkWorkPanel } from '../SessionOverviewPane/LazyLinkWorkPanel';
import { linkedKeyStyleOf } from '../SessionOverviewPane/linkedKeyStyleOf';
import { linkedKeysOf } from './linkedKeysOf';
import { LinkedWorkList } from './LinkedWorkList';
import { originOf } from './originOf';
import { OriginButton } from './OriginButton';

type Props = {
  readonly session: Session;
};

type ListParams = Pick<ComponentProps<typeof LinkedWorkList>, 'recordOf'>;

type Opener = 'more' | 'add';

type OpenParams = {
  readonly next: Opener;
};

export const LinkedWork = ({ session }: Props) => {
  const sessionId = session.id;
  const isArchived = session.archivedAt != null;
  const work = useLinkedWork({ sessionId });
  const origin = originOf({ work });
  const [opener, setOpener] = useState<Opener>('add');
  const openFromAdd = useCallback(() => setOpener('add'), []);
  const { dropdown, query, source, openFresh, closeToTrigger } = useLinkWorkPopover({
    sessionId,
    canLink: !isArchived,
    onOpenRequest: openFromAdd,
  });
  const isOnOverview = useIsOnOverview({ sessionId });
  const drag = useTaskDrag({ sessionId, isEnabled: isOnOverview, onStart: dropdown.close });
  const moreCount = work.count - 1;
  const moreLabel = `Show all ${work.count} linked tasks`;
  const openAs = ({ next }: OpenParams) => {
    setOpener(next);
    openFresh();
  };

  const listOf = ({ recordOf }: ListParams) => (
    <LinkedWorkList
      sessionId={sessionId}
      work={work}
      recordOf={recordOf}
      onOpened={dropdown.close}
      onPress={drag.onPointerDown}
    />
  );

  if (origin === null && isArchived) {
    return null;
  }

  return (
    <span data-linked-work="" className="flex shrink-0 items-center gap-1">
      {origin === null ? null : <OriginButton sessionId={sessionId} origin={origin} />}
      <AnchoredPopover
        dropdown={dropdown}
        role="dialog"
        ariaLabel="Linked tasks"
        className="overflow-hidden p-0"
        bodyClassName="max-h-80"
        anchorClassName="flex items-center gap-1"
        trigger={
          <>
            {moreCount > 0 ? (
              <Tooltip content={moreLabel} isSuppressed={dropdown.open}>
                <Button
                  variant="quiet"
                  size="xs"
                  isFlush
                  intent={actionIntentOf({ verb: moreLabel })}
                  aria-label={moreLabel}
                  aria-haspopup="dialog"
                  aria-expanded={dropdown.open && opener === 'more'}
                  onClick={() => openAs({ next: 'more' })}
                  className="font-normal tabular-nums"
                >
                  {`+${moreCount}`}
                </Button>
              </Tooltip>
            ) : null}
            {isArchived ? null : (
              <Tooltip
                content={
                  origin === null
                    ? 'Link an issue, an error or a thread to this session'
                    : LINK_TASK_LABEL
                }
                shortcut="session.linkWork"
                isSuppressed={dropdown.open}
              >
                <Button
                  variant="quiet"
                  size="xs"
                  isFlush
                  intent={actionIntentOf({ verb: LINK_TASK_LABEL })}
                  aria-label={LINK_TASK_LABEL}
                  aria-haspopup="dialog"
                  aria-expanded={dropdown.open && opener === 'add'}
                  onClick={() => openAs({ next: 'add' })}
                  className="font-normal"
                >
                  {origin === null ? LINK_TASK_LABEL : <Plus size={ICON_SIZE.row} aria-hidden />}
                </Button>
              </Tooltip>
            )}
          </>
        }
      >
        {!dropdown.open ? null : isArchived ? (
          <div style={linkedKeyStyleOf({ keys: linkedKeysOf({ work }) })} className="p-1">
            {listOf({ recordOf: () => null })}
          </div>
        ) : (
          <Suspense fallback={<SkeletonRows label="Loading linked tasks" />}>
            <LazyLinkWorkPanel
              key={`${source ?? ''}:${query}`}
              session={session}
              initialQuery={query}
              {...(source !== null ? { initialSource: source } : {})}
              linkedKeys={linkedKeysOf({ work })}
              renderLinked={listOf}
              onLinked={closeToTrigger}
              onClose={closeToTrigger}
            />
          </Suspense>
        )}
      </AnchoredPopover>
      <span aria-hidden>·</span>
    </span>
  );
};
