import type { ReactNode } from 'react';
import type { AutoLevel, PullRequestFrom } from '@goodboy/core/auto';
import {
  AnchoredPopover,
  Chip,
  ICON_SIZE,
  POPOVER_WIDTH_CLASS,
  POPOVER_WIDTH_PX,
  Tooltip,
  useDropdown,
} from '@goodboy/ui';
import { ChevronDown } from '@goodboy/ui/icons';
import { FactButton } from '../../../shared/components/SettingChip/FactButton';
import { useIsSettingFact } from '../../../shared/components/SettingChip/settingLookContext';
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
  readonly isDisabled: boolean;
  readonly hasShortcut: boolean;
  readonly notice?: ReactNode;
  readonly onPick: (params: PickParams) => void;
};

const OPEN_EVENT = 'goodboy:open-permission-picker';

export const LevelChip = ({
  value,
  reach,
  pullRequestFrom = null,
  isDisabled,
  hasShortcut,
  notice,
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
  const trigger = isFact ? (
    <FactButton
      aria-haspopup="dialog"
      aria-expanded={dropdown.open}
      aria-label={label}
      onClick={dropdown.toggle}
    >
      {`${value} ${copy.name}`}
    </FactButton>
  ) : (
    <Chip
      kind="reference"
      tone="neutral"
      bordered={false}
      as="button"
      onClick={dropdown.toggle}
      hasPopup="dialog"
      expanded={dropdown.open}
      ariaLabel={label}
      className="gap-2 whitespace-nowrap bg-subtle px-3 py-0.5 hover:bg-hover hover:opacity-100 @max-sm:px-2"
      icon={<LevelThermometer level={value} />}
      label={
        <span className="text-foreground">
          <span className="tabular-nums">{value}</span>
          <span className="@max-sm:hidden">{` ${copy.name}`}</span>
        </span>
      }
      trailing={
        <ChevronDown
          size={ICON_SIZE.row}
          aria-hidden
          className="text-faint-foreground @max-sm:hidden"
        />
      }
    />
  );
  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel={`${LEVEL_TITLE} level`}
      className="rounded-lg border-0 bg-subtle ring-1 ring-border-soft"
      trigger={
        hasShortcut ? (
          <Tooltip content={copy.help} shortcut="session.permissions" isSuppressed={dropdown.open}>
            {trigger}
          </Tooltip>
        ) : (
          trigger
        )
      }
    >
      <LevelMenu
        value={value}
        reach={reach}
        pullRequestFrom={pullRequestFrom}
        isDisabled={isDisabled}
        hasShortcut={hasShortcut}
        notice={notice}
        onPick={({ next }) => {
          dropdown.close();
          if (next !== value) {
            onPick({ next });
          }
        }}
      />
    </AnchoredPopover>
  );
};
