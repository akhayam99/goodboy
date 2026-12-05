import { FILM_HULL_INSET } from './FILM_HULL_INSET';
import { FILM_VIEW } from './FILM_VIEW';
import type { FilmLayout } from './FilmLayout';
import type { FilmVars } from './FilmVars';
import { hullStages } from './hullStages';

type Props = {
  readonly layout: FilmLayout;
};

const LANES = ['web', 'pay'] as const;

export const FilmHulls = ({ layout }: Props) => {
  const [, reach] = FILM_HULL_INSET[layout];
  return (
    <svg
      className="fmLayer fmHulls"
      data-layout={layout}
      viewBox={FILM_VIEW[layout]}
      aria-hidden="true"
    >
      {LANES.map((lane) => {
        const stages = hullStages({ layout, lane });
        const [first] = stages;
        const groupStyle: FilmVars = {
          transformOrigin: `${first.origin[0]}px ${first.origin[1]}px`,
          strokeWidth: reach * 2,
        };
        return (
          <g key={lane} className="fmHull" data-lane={lane} style={groupStyle}>
            {stages.map((stage) => {
              const style: FilmVars = {
                '--grow': `var(--${stage.beat})`,
                transformOrigin: `${stage.origin[0]}px ${stage.origin[1]}px`,
              };
              return <path key={stage.beat} d={stage.d} style={style} />;
            })}
          </g>
        );
      })}
    </svg>
  );
};
