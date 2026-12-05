import { FILM_EFFORT_STEP } from './FILM_EFFORT_STEP';
import type { FilmEffort } from './FilmEffort';

type Props = {
  readonly effort: FilmEffort;
};

const SEGMENTS = [1, 2, 3] as const;

export const FilmEffortMeter = ({ effort }: Props) => {
  const step = FILM_EFFORT_STEP[effort];
  return (
    <span className="fmEffort" role="img" aria-label={`Effort ${effort}, ${step} of 3`}>
      {SEGMENTS.map((segment) => (
        <span key={segment} className="fmEffortStep" data-on={segment <= step ? 'on' : 'off'} />
      ))}
    </span>
  );
};
