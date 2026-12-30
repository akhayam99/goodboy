import { Button, ICON_SIZE } from '@goodboy/ui';
import type { TeamSheet } from './teamSheetTypes';
import { TEAM_VERBS } from './TEAM_VERBS';

type PickParams = { readonly sheet: TeamSheet };

type Props = {
  readonly sheets: ReadonlyArray<TeamSheet>;
  readonly onPick: (params: PickParams) => void;
};

export const TeamAsideVerbs = ({ sheets, onPick }: Props) => (
  <div className="flex min-w-0 flex-col items-start gap-1">
    {TEAM_VERBS.filter(({ sheet }) => sheets.includes(sheet)).map(
      ({ sheet, label, icon: Icon }) => (
        <Button
          key={sheet}
          variant="quiet"
          size="md"
          isFlush
          className="min-w-0 max-w-full"
          onClick={() => onPick({ sheet })}
        >
          <Icon size={ICON_SIZE.control} aria-hidden className="shrink-0" />
          <span className="min-w-0 truncate">{label}</span>
        </Button>
      ),
    )}
  </div>
);
