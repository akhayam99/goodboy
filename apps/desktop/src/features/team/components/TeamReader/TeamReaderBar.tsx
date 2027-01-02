import { useContext } from 'react';
import { Button, cn, DrawerBackLink, IconButton } from '@goodboy/ui';
import { Check, Clock, SquareArrowOutUpRight } from '@goodboy/ui/icons';
import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { requestOpenLink } from '../../../../shared/lib/requestOpenLink';
import { StageCellCloseContext } from '../../../../shared/navigation/StageCellCloseContext';
import { usePressed } from '../../../../shared/hooks/usePressed';
import { countNoun } from '../../../../shared/utils/countNoun';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import type { TeamActions } from '../../hooks/useTeamActions';
import { useOpenInSlack } from '../../hooks/useOpenInSlack';
import type { TeamRow } from '../../rows/teamRowTypes';
import { isBugChannel } from '../../view/isBugChannel';
import type { TeamSpot } from '../../view/teamSpotOf';
import { TeamSpotIcon } from '../TeamSpotIcon';
import { TeamLinkedSessions } from './TeamLinkedSessions';
import { TeamLookButton } from './TeamLookButton';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
  readonly row: TeamRow | null;
  readonly spot: TeamSpot;
  readonly peopleCount: number;
  readonly isAsideOpen: boolean;
  readonly isLookShown: boolean;
  readonly isLookBusy: boolean;
  readonly actions: TeamActions;
  readonly onLook: () => void;
  readonly onLeave: () => void;
  readonly onBack: () => void;
};

type LeaveParams = {
  readonly press: 'done' | 'later';
};

export const TeamReaderBar = ({
  workspaceId,
  thread,
  row,
  spot,
  peopleCount,
  isAsideOpen,
  isLookShown,
  isLookBusy,
  actions,
  onLook,
  onLeave,
  onBack,
}: Props) => {
  const closeCell = useContext(StageCellCloseContext);
  const { pressedKey, press } = usePressed();
  const task = useAppStore(
    (state) => state.teamTasks[teamThreadKeyOf({ workspaceId, ...thread })] ?? null,
  );
  const openInSlack = useOpenInSlack({ workspaceId, thread });
  const putAway = async ({ press: kind }: LeaveParams): Promise<void> => {
    if (row !== null && (await actions[kind]({ row }))) {
      onLeave();
    }
  };
  return (
    <div className="flex min-w-0 shrink-0 flex-col">
      <div
        className={cn(
          'flex min-w-0',
          isAsideOpen ? '@min-[1100px]/team:hidden' : '@min-[720px]/team:hidden',
        )}
      >
        <DrawerBackLink back={{ label: NAMES.team, onBack }} />
      </div>
      <div className="flex h-12 shrink-0 items-center justify-between gap-default px-default">
        <div className="flex min-w-0 items-center gap-tight">
          <div className="flex h-5 min-w-0 flex-wrap items-center gap-x-tight overflow-hidden">
            <span className="flex h-5 min-w-0 max-w-full items-center gap-1">
              <TeamSpotIcon kind={spot.kind} />
              <h2 className="min-w-0 truncate text-ui text-foreground">{spot.name}</h2>
            </span>
            {peopleCount === 0 || spot.isTalk ? null : (
              <span className="flex h-5 shrink-0 items-center text-meta tabular-nums text-faint-foreground">
                {countNoun({ count: peopleCount, one: 'person', many: 'people' })}
              </span>
            )}
          </div>
          <TeamLinkedSessions workspaceId={workspaceId} thread={thread} />
          {task === null ? null : (
            <Button
              variant="secondary"
              size="xs"
              className="shrink-0 @max-[320px]:hidden"
              aria-label={`Open ${task.key}`}
              onClick={() => requestOpenLink({ url: task.url })}
            >
              <span className="min-w-0 truncate">{task.key}</span>
            </Button>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {isLookShown ? (
            <TeamLookButton
              isFirst={isBugChannel({ spot })}
              isDisabled={isLookBusy}
              onLook={onLook}
            />
          ) : null}
          <IconButton
            icon={SquareArrowOutUpRight}
            label="Open in Slack"
            shortcut={shortcutGlyphs('list.openInTool')}
            busy={pressedKey === 'open'}
            onClick={() => void press({ key: 'open', task: openInSlack })}
          />
          {row === null ? null : (
            <>
              <IconButton
                icon={Clock}
                label="Later"
                shortcut={shortcutGlyphs('list.later')}
                busy={pressedKey === 'later'}
                onClick={() =>
                  void press({ key: 'later', task: () => putAway({ press: 'later' }) })
                }
              />
              <IconButton
                icon={Check}
                label="Done"
                shortcut={shortcutGlyphs('list.dismiss')}
                busy={pressedKey === 'done'}
                onClick={() => void press({ key: 'done', task: () => putAway({ press: 'done' }) })}
              />
            </>
          )}
          {closeCell}
        </div>
      </div>
    </div>
  );
};
