import { ICON_SIZE, Tooltip, TruncatedText, tintClasses } from '@goodboy/ui';
import type { TrailResult } from './trailResultsOf';

type Props = {
  readonly results: ReadonlyArray<TrailResult>;
};

const MOST_MARKS = 3;

export const TrailResults = ({ results }: Props) => {
  const [first, ...rest] = results;
  if (first === undefined) {
    return null;
  }
  return (
    <>
      {[first, ...rest.slice(0, MOST_MARKS - 1)].map(({ id, mark, text }, index) => {
        const { icon: Icon, tone } = mark;
        const className = tone === 'neutral' ? undefined : tintClasses(tone).icon;
        return index === 0 ? (
          <span key={id} className="flex min-w-0 items-center gap-1">
            <Icon size={ICON_SIZE.row} aria-hidden className={className} />
            <TruncatedText className="min-w-0 tabular-nums">{text}</TruncatedText>
          </span>
        ) : (
          <Tooltip key={id} content={text}>
            <span role="img" aria-label={text} className="flex shrink-0">
              <Icon size={ICON_SIZE.row} aria-hidden className={className} />
            </span>
          </Tooltip>
        );
      })}
    </>
  );
};
