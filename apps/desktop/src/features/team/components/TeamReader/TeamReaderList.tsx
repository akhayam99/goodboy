import {
  cn,
  DrawerBackLink,
  EmptyLine,
  ScrollFade,
  TruncatedText,
  useEscapeLayer,
} from '@goodboy/ui';
import { useRef } from 'react';
import { useScrollAnchor } from '../../../../shared/hooks/useScrollAnchor';
import { NAMES } from '../../../../shared/utils/names';
import type { TeamRow } from '../../rows/teamRowTypes';
import { teamDaysOf } from '../../view/teamDaysOf';
import type { TeamGroupKey, TeamOpen } from '../../view/teamGroupTypes';
import { teamRowKeyOf } from '../../view/teamRowKeyOf';
import type { TeamWords } from '../../view/teamWordsTypes';
import { TeamReaderRow } from './TeamReaderRow';

type Props = {
  readonly label: string;
  readonly rows: ReadonlyArray<TeamRow>;
  readonly group: TeamGroupKey;
  readonly heldTs: ReadonlyMap<string, string>;
  readonly isAllRead: boolean;
  readonly openKey: string;
  readonly words: TeamWords;
  readonly now: number;
  readonly isAsideOpen: boolean;
  readonly isShown: boolean;
  readonly onOpen: TeamOpen;
  readonly onBack: () => void;
};

const ROW = '[data-team-row]';

export const TeamReaderList = ({
  label,
  rows,
  group,
  heldTs,
  isAllRead,
  openKey,
  words,
  now,
  isAsideOpen,
  isShown,
  onOpen,
  onBack,
}: Props) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  useEscapeLayer(onBack);
  useScrollAnchor({ viewportRef, rowSelector: ROW });
  return (
    <section
      aria-label={label}
      className={cn(
        'flex min-h-0 w-78 shrink-0 flex-col gap-tight border-r border-border-soft px-3',
        isAsideOpen ? '@max-[1100px]/team:hidden' : '@max-[720px]/team:hidden',
      )}
    >
      <div className="flex h-10 min-w-0 items-center justify-between gap-default pr-default">
        <DrawerBackLink back={{ label: NAMES.team, onBack }} />
        <TruncatedText className="min-w-0 pt-tight text-meta text-muted-foreground">
          {label}
        </TruncatedText>
      </div>
      <ScrollFade edge="line" className="min-h-0 flex-1" viewportRef={viewportRef}>
        <div className="flex min-w-0 flex-col gap-default">
          {rows.length === 0 && isAllRead ? (
            <EmptyLine className="px-default">No recent threads here.</EmptyLine>
          ) : null}
          {teamDaysOf({ rows, group, heldTs, now }).map(({ heading, rows: inDay }) => (
            <div key={heading ?? group} className="flex min-w-0 flex-col gap-1">
              {heading === null ? null : (
                <h3 className="px-default text-meta text-faint-foreground">{heading}</h3>
              )}
              <ul
                {...(heading !== null && { 'aria-label': heading })}
                className="flex min-w-0 flex-col gap-0.5"
              >
                {inDay.map((row) => {
                  const key = teamRowKeyOf(row);
                  return (
                    <TeamReaderRow
                      key={key}
                      row={row}
                      group={group}
                      heading={heading}
                      isOpen={key === openKey}
                      isListShown={key !== openKey || isShown}
                      words={words}
                      now={now}
                      onOpen={onOpen}
                    />
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </ScrollFade>
    </section>
  );
};
