import { BrandMark } from '../../components/BrandIcons';
import type { FilmTool } from './FilmTool';
import type { FilmVars } from './FilmVars';

type Props = {
  readonly tool: FilmTool;
  readonly angle: number;
};

export const FilmOrbit = ({ tool, angle }: Props) => {
  const style: FilmVars = { '--a': `${angle}deg` };
  return (
    <span className="fmOrbit" style={style} data-brand={tool.brand}>
      <span className="fmOrbitTile">
        <BrandMark brand={tool.brand} size={24} />
      </span>
      <span className="fmOrbitName">{tool.name}</span>
    </span>
  );
};
