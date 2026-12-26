import { Plus } from '@goodboy/ui/icons';
import { Divider, PopoverPin } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { NAMES } from '../../../../shared/utils/names';
import { openNewWorkspace } from '../../openNewWorkspace';
import { openWorkspacePage } from '../../openWorkspacePage';
import { SwitcherActionRow } from './SwitcherActionRow';
import { SWITCHER_NEW_ID, SWITCHER_SETTINGS_ID } from './switcherActionIds';

type RowParams = {
  readonly id: string;
};

type LeaveParams = {
  readonly action: () => void;
};

type Props = {
  readonly activeId: string | null;
  readonly hasWorkspace: boolean;
  readonly onFocusRow: (params: RowParams) => void;
  readonly onLeave: () => void;
};

const SETTINGS_LABEL = 'Workspace settings';

export const SwitcherFoot = ({ activeId, hasWorkspace, onFocusRow, onLeave }: Props) => {
  const leaveFor = ({ action }: LeaveParams): void => {
    onLeave();
    action();
  };
  return (
    <PopoverPin edge="end">
      <Divider />
      <div className="flex flex-col gap-0.5 p-1">
        <SwitcherActionRow
          id={SWITCHER_NEW_ID}
          icon={Plus}
          label={NAMES.newWorkspace}
          isActive={activeId === SWITCHER_NEW_ID}
          onFocus={() => onFocusRow({ id: SWITCHER_NEW_ID })}
          onSelect={() => leaveFor({ action: openNewWorkspace })}
        />
        {hasWorkspace ? (
          <SwitcherActionRow
            id={SWITCHER_SETTINGS_ID}
            icon={CONCEPT_ICONS.settings}
            label={SETTINGS_LABEL}
            isActive={activeId === SWITCHER_SETTINGS_ID}
            onFocus={() => onFocusRow({ id: SWITCHER_SETTINGS_ID })}
            onSelect={() => leaveFor({ action: () => openWorkspacePage({ section: 'overview' }) })}
          />
        ) : null}
      </div>
    </PopoverPin>
  );
};
