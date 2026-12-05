import { FILM_ANCHORS } from './FILM_ANCHORS';
import { FILM_GRAPH } from './FILM_GRAPH';
import { FilmNodeCard } from './FilmNodeCard';
import type { FilmVars } from './FilmVars';
import { placeVars } from './placeVars';

const SLOT = FILM_GRAPH.find((node) => node.id === 'iw');
const FROM = FILM_ANCHORS.n1;

export const FilmSpawn = () => {
  if (SLOT === undefined || FROM === undefined) {
    return null;
  }
  const style: FilmVars = {
    ...placeVars({
      place: { wide: [FROM.wide[0], FROM.wide[1]], tall: [FROM.tall[0], FROM.tall[1]] },
    }),
    ...placeVars({ place: SLOT.place, key: 's' }),
    '--in': 'var(--rise)',
    '--run': 'var(--rise)',
    '--done': 'var(--iDone)',
  };
  return (
    <div className="fmAt fmNode fmSpawn" style={style} data-kind="implementer">
      <FilmNodeCard
        kind="implementer"
        model={{ provider: 'anthropic', name: 'Sonnet 5.5' }}
        effort="high"
        note="Briefed"
      />
    </div>
  );
};
