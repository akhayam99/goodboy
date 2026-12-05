import type { FilmGraphNode } from './FilmGraphNode';
import { FilmNodeCard } from './FilmNodeCard';
import type { FilmVars } from './FilmVars';
import { placeVars } from './placeVars';

type Props = {
  readonly node: FilmGraphNode;
};

const NOTES: Readonly<Record<string, string>> = {
  iw: 'Out of tokens',
  rv: 'Approved',
};

export const FilmNode = ({ node }: Props) => {
  const style: FilmVars = {
    ...placeVars({ place: node.place }),
    '--in': `var(--${node.beat})`,
    '--run': `var(--${node.start})`,
    '--done': `var(--${node.done})`,
  };
  return (
    <div
      className="fmAt fmNode"
      style={style}
      data-id={node.id}
      data-kind={node.kind}
      data-stops={node.id === 'iw' ? '' : undefined}
    >
      <FilmNodeCard
        kind={node.kind}
        model={node.model}
        effort={node.effort}
        note={NOTES[node.id] ?? ''}
      />
    </div>
  );
};
