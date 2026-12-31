import { IconButton } from '@goodboy/ui';
import type { TeamVerbKey } from './teamSheetTypes';
import { TEAM_VERBS } from './TEAM_VERBS';

type PickParams = { readonly verb: TeamVerbKey };

type Props = {
  readonly verbs: ReadonlyArray<TeamVerbKey>;
  readonly onPick: (params: PickParams) => void;
};

export const TeamAsideMore = ({ verbs, onPick }: Props) => (
  <>
    {TEAM_VERBS.filter(({ verb }) => verbs.includes(verb)).map(({ verb, label, icon }) => (
      <IconButton key={verb} icon={icon} label={label} onClick={() => onPick({ verb })} />
    ))}
  </>
);
