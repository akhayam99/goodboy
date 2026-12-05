import { BrandMark } from '../../components/BrandIcons';
import type { FilmEffort } from './FilmEffort';
import { FilmEffortMeter } from './FilmEffortMeter';
import type { FilmModelName } from './FilmModelName';

type Props = {
  readonly model: FilmModelName;
  readonly effort: FilmEffort;
};

export const FilmTag = ({ model, effort }: Props) => (
  <span className="fmTag" data-brand={model.provider}>
    <BrandMark brand={model.provider} size={10} />
    <span className="fmTagModel">{model.name}</span>
    <FilmEffortMeter effort={effort} />
  </span>
);
