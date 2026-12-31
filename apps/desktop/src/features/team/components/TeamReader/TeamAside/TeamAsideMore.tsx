import { IconButton } from '@goodboy/ui';
import type { TeamSheet } from './teamSheetTypes';
import { TEAM_VERBS } from './TEAM_VERBS';

type PickParams = { readonly sheet: TeamSheet };

type Props = {
  readonly sheets: ReadonlyArray<TeamSheet>;
  readonly onPick: (params: PickParams) => void;
};

export const TeamAsideMore = ({ sheets, onPick }: Props) => (
  <>
    {TEAM_VERBS.filter(({ sheet }) => sheets.includes(sheet)).map(({ sheet, label, icon }) => (
      <IconButton key={sheet} icon={icon} label={label} onClick={() => onPick({ sheet })} />
    ))}
  </>
);
