import type { ReactNode } from 'react';
import type { AutoLevel, PullRequestFrom } from '@goodboy/core/auto';
import { ChevronDown } from '@goodboy/ui/icons';
import {
  AnchoredPopover,
  ICON_SIZE,
  POPOVER_WIDTH_CLASS,
  POPOVER_WIDTH_PX,
  Tooltip,
  useDropdown,
} from '@goodboy/ui';
import { ComposerSetting } from '../../../shared/components/ComposerSurface/ComposerSetting';
import { FactButton } from '../../../shared/components/SettingChip/FactButton';
import { useIsSettingFact } from '../../../shared/components/SettingChip/settingLookContext';
import type { ModeHold } from '../../../shared/hooks/useModeHold';
import { modeHoldLineOf } from '../../permissions/modeHoldLineOf';
import { LevelMenu } from './LevelMenu';
import { LevelThermometer } from './LevelThermometer';
import { LEVEL_COPY, LEVEL_TITLE, levelLabelOf } from './levelCopy';

type PickParams = {
  readonly next: AutoLevel;
};

type Props = {
  readonly value: AutoLevel;
  readonly reach: string | null;
  readonly pullRequestFrom?: PullRequestFrom | null;
  readonly hold?: ModeHold | null;
  readonly isDisabled: boolean;
  readonly hasShortcut: boolean;
  readonly isChanged?: boolean;
  readonly isNameShown?: boolean;
  readonly notice?: ReactNode;
  readonly footer?: ReactNode;
  readonly onPick: (params: PickParams) => void;
};

const OPEN_EVENT = 'goodboy:open-permission-picker';

export const LevelChip = ({
  value,
  reach,
  pullRequestFrom = null,
  hold = null,
  isDisabled,
  hasShortcut,
  isChanged = false,
  isNameShown = false,
  notice,
  footer,
  onPick,
}: Props) => {
  const dropdown = useDropdown({
    width: POPOVER_WIDTH_CLASS.wide,
    expectedWidth: POPOVER_WIDTH_PX.wide,
    expectedHeight: 320,
    ...(hasShortcut && { openEvent: OPEN_EVENT }),
  });
  const isFact = useIsSettingFact();
  const copy = LEVEL_COPY[value];
  const label = levelLabelOf({ level: value });
  const holdLine = hold === null ? null : modeHoldLineOf({ level: value, hold });
  const tooltip = holdLine ?? copy.help;
  const menu = (
    <LevelMenu
      value={value}
      reach={reach}
      pullRequestFrom={pullRequestFrom}
      hold={hold}
      isDisabled={isDisabled}
      hasShortcut={hasShortcut}
      notice={notice}
      footer={footer}
      onPick={({ next }) => {
        dropdown.close();
        if (next !== value) {
          onPick({ next });
        }
      }}
    />
  );

  if (!isFact) {
    return (
      <ComposerSetting
        dropdown={dropdown}
        name={label}
        title={`${LEVEL_TITLE} level`}
        icon={<LevelThermometer level={value} />}
        value={
          isNameShown ? (
            <span className="flex items-center gap-tight">
              {`${value} · ${copy.name}`}
              <ChevronDown size={ICON_SIZE.row} aria-hidden className="text-faint-foreground" />
            </span>
          ) : (
            <span className="tabular-nums @max-lg:hidden">{value}</span>
          )
        }
        isChanged={isChanged}
        tooltip={tooltip}
        {...(hasShortcut && { shortcut: 'session.permissions' as const })}
      >
        {menu}
      </ComposerSetting>
    );
  }

  const trigger = (
    <FactButton
      aria-haspopup="dialog"
      aria-expanded={dropdown.open}
      aria-label={label}
      onClick={dropdown.toggle}
    >
      {`${value} ${copy.name}`}
    </FactButton>
  );
  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel={`${LEVEL_TITLE} level`}
      className="rounded-lg border-0 bg-subtle ring-1 ring-border-soft"
      trigger={
        hasShortcut ? (
          <Tooltip content={tooltip} shortcut="session.permissions" isSuppressed={dropdown.open}>
            {trigger}
          </Tooltip>
        ) : (
          trigger
        )
      }
    >
      {menu}
    </AnchoredPopover>
  );
};
