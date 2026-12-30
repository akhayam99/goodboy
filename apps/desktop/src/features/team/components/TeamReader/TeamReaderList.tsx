import { DrawerBackLink, InteractiveRow, ScrollFade, StatusDot, useEscapeLayer } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import { formatSpan } from '../../../../shared/utils/time/formatSpan';
import type { TeamRow } from '../../rows/teamRowTypes';
import { teamFaceOf } from '../../view/teamFaceOf';
import type { TeamGroupKey, TeamOpen } from '../../view/teamGroupTypes';
import { teamLineOf } from '../../view/teamLineOf';
import { teamRowKeyOf } from '../../view/teamRowKeyOf';
import { teamSpotOf } from '../../view/teamSpotOf';
import type { TeamWords } from '../../view/teamWordsTypes';
import { TeamAvatar } from '../TeamAvatar';

type Props = {
  readonly label: string;
  readonly position: string | null;
  readonly rows: ReadonlyArray<TeamRow>;
  readonly group: TeamGroupKey;
  readonly openKey: string;
  readonly words: TeamWords;
  readonly now: number;
  readonly onOpen: TeamOpen;
  readonly onBack: () => void;
};

export const TeamReaderList = ({
  label,
  position,
  rows,
  group,
  openKey,
  words,
  now,
  onOpen,
  onBack,
}: Props) => {
  useEscapeLayer(onBack);
  return (
    <div className="flex min-h-0 w-78 shrink-0 flex-col gap-tight border-r border-border-soft px-3 @max-[720px]:hidden">
      <div className="flex h-12 min-w-0 items-center justify-between gap-default pr-3">
        <DrawerBackLink back={{ label: NAMES.team, onBack }} />
        <span className="flex min-w-0 gap-1 pt-tight text-meta tabular-nums text-faint-foreground">
          <span className="min-w-0 truncate">{label}</span>
          {position === null ? null : <span className="shrink-0">{position}</span>}
        </span>
      </div>
      <ScrollFade className="min-h-0 flex-1">
        <ul className="flex min-w-0 flex-col gap-0.5">
          {rows.map((row) => {
            const key = teamRowKeyOf(row);
            const face = teamFaceOf({ person: row.person, words });
            const said = teamLineOf({
              text: row.reasonText ?? row.title,
              fileNames: row.reasonText === null ? row.titleFiles : [],
              words,
            });
            const isTalk = group === 'talks';
            const line = isTalk && row.isTitleMine ? `You: ${said}` : said;
            const name = isTalk ? teamSpotOf({ channelId: row.channelId, words }).name : face.name;
            return (
              <li key={key} className="flex min-w-0 flex-col">
                <InteractiveRow
                  label={`Open ${name}: ${line}`}
                  isSelected={key === openKey}
                  onOpen={() => onOpen({ row, group })}
                  className="flex h-14 min-w-0 items-center gap-tight px-default"
                >
                  {row.isNew && key !== openKey ? (
                    <span className="absolute inset-y-0 left-1 flex items-center">
                      <StatusDot tone="unread" size="sm" ariaLabel="New" />
                    </span>
                  ) : null}
                  <TeamAvatar face={face} size="xl" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-ui text-foreground">{name}</span>
                    <span className="truncate text-meta text-muted-foreground">{line}</span>
                  </span>
                  <span className="shrink-0 text-meta tabular-nums text-faint-foreground">
                    {formatSpan({ from: Number(row.reasonTs ?? row.lastTs) * 1000, to: now })}
                  </span>
                </InteractiveRow>
              </li>
            );
          })}
        </ul>
      </ScrollFade>
    </div>
  );
};
