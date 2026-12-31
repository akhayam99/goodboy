import { Button, ICON_SIZE } from '@goodboy/ui';
import type { TeamVerbKey } from './teamSheetTypes';
import { TEAM_VERBS } from './TEAM_VERBS';

type PickParams = { readonly verb: TeamVerbKey };

type Props = {
  readonly verbs: ReadonlyArray<TeamVerbKey>;
  readonly onPick: (params: PickParams) => void;
};

export const TeamAsideVerbs = ({ verbs, onPick }: Props) => (
  <div className="flex min-w-0 flex-col items-start gap-1">
    {TEAM_VERBS.filter(({ verb }) => verbs.includes(verb)).map(({ verb, label, icon: Icon }) => (
      <Button
        key={verb}
        variant="quiet"
        size="md"
        isFlush
        className="min-w-0 max-w-full"
        onClick={() => onPick({ verb })}
      >
        <Icon size={ICON_SIZE.control} aria-hidden className="shrink-0" />
        <span className="min-w-0 truncate">{label}</span>
      </Button>
    ))}
  </div>
);
