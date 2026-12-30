import { ICON_SIZE, IconButton, OverflowMenu } from '@goodboy/ui';
import { Plus } from '@goodboy/ui/icons';
import type { TeamSheet } from './teamSheetTypes';
import { TEAM_VERBS } from './TEAM_VERBS';

type PickParams = { readonly sheet: TeamSheet };

type Props = {
  readonly sheets: ReadonlyArray<TeamSheet>;
  readonly onPick: (params: PickParams) => void;
};

export const TeamAsideMore = ({ sheets, onPick }: Props) => {
  const [first, ...others] = TEAM_VERBS.filter(({ sheet }) => sheets.includes(sheet));
  if (first === undefined) {
    return null;
  }
  if (others.length === 0) {
    return (
      <IconButton
        icon={first.icon}
        label={first.label}
        onClick={() => onPick({ sheet: first.sheet })}
      />
    );
  }
  return (
    <OverflowMenu
      size="control"
      trigger={<Plus size={ICON_SIZE.control} aria-hidden />}
      entries={TEAM_VERBS.map(({ sheet, label, icon }) => ({
        kind: 'item' as const,
        key: sheet,
        label,
        icon,
        onSelect: () => onPick({ sheet }),
      })).filter(({ key }) => sheets.some((sheet) => sheet === key))}
    />
  );
};
