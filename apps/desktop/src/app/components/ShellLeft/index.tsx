import { ShellRail, ShellRailItem, SidebarSection } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { OpenSessions } from '../../../features/workspace/components/OpenSessions';
import { PinnedSessions } from '../../../features/workspace/components/PinnedSessions';
import { RepoPullBadge } from '../../../features/workspace/components/RepoPullBadge';
import { PinDropGhost } from '../../../features/workspace/pinDrag/PinDropGhost';
import { WorkspaceIdentityRow } from '../../../features/workspace/components/WorkspaceIdentityRow';
import { useCurrentSession } from '../../../store';
import { useColumnPlace } from '../../hooks/useColumnPlace';
import type { ShellArrangement } from '../../shellArrangement';
import { UpdateArrivalCard } from '../../../features/updater/components/UpdateArrivalCard';
import { useUpdateCardState } from '../../../features/updater/hooks/useUpdateCardState';
import { UpdateRailMark } from '../../../features/updater/components/UpdateRailMark';
import { NewSessionRow } from './NewSessionRow';
import { ProfileRow } from './ProfileRow';
import { ShellTourCard } from './ShellTourCard';
import { RailDoor } from './RailDoor';
import { COLUMN_DOORS, type ColumnActions } from './columnDoors';
import { useDoorSignals } from './useDoorSignals';
import { useRailFootEffects } from './useRailFootEffects';
import type { ColumnPlace } from '../../../shared/navigation/columnPlace';
import { destinationOf } from '../../../shared/navigation/destinationOf';
import type { RailBand } from '../../../shared/navigation/destinations';
import { railRowOf } from '../../../shared/navigation/railRowOf';

type Props = {
  readonly arrangement: ShellArrangement;
  readonly workspaceId: WorkspaceId | null;
  readonly actions: ColumnActions;
  readonly placeOverride?: ColumnPlace;
};

const SETTINGS = destinationOf({ id: 'settings' });

const SETTINGS_TOOLTIP = `${SETTINGS.label}. ${SETTINGS.meaning ?? ''}`;

const DAILY_DOORS = COLUMN_DOORS.filter((door) => door.group === 'daily');

const RAIL_BANDS = [...new Set(DAILY_DOORS.map((door) => door.band))];

const BAND_LABELS = {
  work: 'Work',
  people: 'People',
  place: 'This workspace',
} as const satisfies Record<RailBand, string>;

const SETUP_DOORS = COLUMN_DOORS.filter((door) => door.group === 'setup');

export const ShellLeft = ({ arrangement, workspaceId, actions, placeOverride }: Props) => {
  const storePlace = useColumnPlace();
  const columnPlace = placeOverride === undefined ? storePlace : placeOverride;
  const isSessionListed = useCurrentSession() !== null;
  const place = railRowOf({ place: columnPlace, isSessionListed });
  const isInSession = place === 'session';
  const signals = useDoorSignals({});
  const { anchorRef } = useRailFootEffects({});
  const hasUpdate = useUpdateCardState().state !== null;
  const isInWorkspace = arrangement.columnScope === 'workspace';
  return (
    <ShellRail label="Places" form="sidebar">
      {isInWorkspace ? (
        <>
          <div className="flex w-full shrink-0 flex-col gap-tight">
            <WorkspaceIdentityRow isCurrent={place === 'workspace'} />
            <NewSessionRow isCurrent={place === 'new'} />
          </div>
          {RAIL_BANDS.map((band) => (
            <SidebarSection key={band} label={BAND_LABELS[band]} isLabelShown={false}>
              {DAILY_DOORS.filter((door) => door.band === band).map((door) => (
                <RailDoor
                  key={door.id}
                  door={door}
                  place={place}
                  signal={signals[door.id]}
                  actions={actions}
                  badge={
                    door.id === 'workspacePage' && workspaceId !== null ? (
                      <RepoPullBadge
                        key={workspaceId}
                        workspaceId={workspaceId}
                        place="sidebar"
                        isOnPill={place === 'workspacePage'}
                      />
                    ) : null
                  }
                />
              ))}
            </SidebarSection>
          ))}
          {workspaceId === null ? null : (
            <>
              <PinnedSessions workspaceId={workspaceId} isInSession={isInSession} />
              <OpenSessions workspaceId={workspaceId} isInSession={isInSession} />
              <PinDropGhost />
            </>
          )}
        </>
      ) : null}
      {isInWorkspace && workspaceId !== null ? null : (
        <span aria-hidden data-rail-break="setup" className="min-h-0 flex-1" />
      )}
      {isInWorkspace
        ? SETUP_DOORS.map((door) => (
            <RailDoor
              key={door.id}
              door={door}
              place={place}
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
      {isInWorkspace ? <ShellTourCard /> : null}
      {isInWorkspace ? <ProfileRow /> : null}
    </ShellRail>
  );
};
