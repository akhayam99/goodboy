import { ShellRail, ShellRailItem, type ShellRailMark } from '@goodboy/ui';
import { Plus } from '@goodboy/ui/icons';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { selectSessionDraft } from '../../../store/slices/sessionDraft/selectSessionDraft';
import { hasSessionDraftContent } from '../../../store/slices/sessionDraft/hasSessionDraftContent';
import { requestNewSession } from '../../../features/session/requestNewSession';
import { WorkspaceIdentityRow } from '../../../features/workspace/components/WorkspaceIdentityRow';
import { useColumnPlace } from '../../hooks/useColumnPlace';
import type { ShellArrangement } from '../../shellArrangement';
import { UpdateArrivalCard } from '../../../features/updater/components/UpdateArrivalCard';
import { useUpdateCardState } from '../../../features/updater/hooks/useUpdateCardState';
import { UpdateRailMark } from '../../../features/updater/components/UpdateRailMark';
import { HelpMenu } from './HelpMenu';
import { RailDoor } from './RailDoor';
import { COLUMN_DOORS, type ColumnActions } from './columnDoors';
import { useDoorSignals } from './useDoorSignals';
import { useRailFootEffects } from './useRailFootEffects';
import type { ColumnPlace } from '../../../shared/navigation/columnPlace';
import { destinationOf } from '../../../shared/navigation/destinationOf';
import { railPlaceOf } from '../../../shared/navigation/railPlaceOf';

type Props = {
  readonly arrangement: ShellArrangement;
  readonly workspaceId: WorkspaceId | null;
  readonly actions: ColumnActions;
  readonly placeOverride?: ColumnPlace;
};

const DRAFT_MARK: ShellRailMark = { kind: 'dot', name: 'draft in progress' };

const SETTINGS = destinationOf({ id: 'settings' });

const SETTINGS_TOOLTIP = `${SETTINGS.label}. ${SETTINGS.meaning ?? ''}`;

const DAILY_DOORS = COLUMN_DOORS.filter((door) => door.group === 'daily');

const REFERENCE_DOORS = COLUMN_DOORS.filter((door) => door.group === 'reference');

const SETUP_DOORS = COLUMN_DOORS.filter((door) => door.group === 'setup');

export const ShellLeft = ({ arrangement, workspaceId, actions, placeOverride }: Props) => {
  const storePlace = useColumnPlace();
  const columnPlace = placeOverride === undefined ? storePlace : placeOverride;
  const place = railPlaceOf({ place: columnPlace });
  const isInSession = columnPlace === null;
  const hasDraft = useAppStore((state) =>
    workspaceId === null
      ? false
      : hasSessionDraftContent({ draft: selectSessionDraft({ state, workspaceId }) }),
  );
  const isDraftWaiting = hasDraft && place !== 'new';
  const signals = useDoorSignals({});
  const { anchorRef } = useRailFootEffects({});
  const hasUpdate = useUpdateCardState().state !== null;
  const isInWorkspace = arrangement.columnScope === 'workspace';
  return (
    <ShellRail label="Places">
      {isInWorkspace ? (
        <>
          <WorkspaceIdentityRow />
          <ShellRailItem
            id="new"
            icon={Plus}
            label="New session"
            word="New"
            shortcut="session.new"
            mark={isDraftWaiting ? DRAFT_MARK : null}
            isOutlined
            isCurrent={place === 'new'}
            onSelect={requestNewSession}
          />
          {DAILY_DOORS.map((door) => (
            <RailDoor
              key={door.id}
              door={door}
              place={place}
              isInSession={isInSession}
              signal={signals[door.id]}
              actions={actions}
            />
          ))}
          <span aria-hidden data-rail-break="reference" className="h-2 shrink-0" />
          {REFERENCE_DOORS.map((door) => (
            <RailDoor
              key={door.id}
              door={door}
              place={place}
              isInSession={isInSession}
              signal={signals[door.id]}
              actions={actions}
            />
          ))}
        </>
      ) : null}
      <span aria-hidden data-rail-break="setup" className="min-h-0 flex-1" />
      {isInWorkspace
        ? SETUP_DOORS.map((door) => (
            <RailDoor
              key={door.id}
              door={door}
              place={place}
              isInSession={isInSession}
              signal={signals[door.id]}
              actions={actions}
            />
          ))
        : null}
      <ShellRailItem
        id="settings"
        icon={SETTINGS.icon}
        label={SETTINGS.label}
        tooltip={SETTINGS_TOOLTIP}
        shortcut="settings.open"
        isCurrent={place === 'settings'}
        onSelect={actions.openSettings}
      />
      <UpdateArrivalCard
        anchorRef={anchorRef}
        onOpenChangelog={actions.openChangelog}
        isBesideAnchor
      />
      {hasUpdate ? (
        <div ref={anchorRef} className="flex w-full">
          <UpdateRailMark />
        </div>
      ) : null}
      <HelpMenu actions={actions} />
    </ShellRail>
  );
};
