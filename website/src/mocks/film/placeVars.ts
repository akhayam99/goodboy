import type { FilmPlace } from './FilmPlace';

type Params = {
  readonly place: FilmPlace;
  readonly key?: string;
};

export const placeVars = ({ place, key = '' }: Params) => ({
  [`--${key}xw`]: place.wide[0],
  [`--${key}yw`]: place.wide[1],
  [`--${key}xt`]: place.tall[0],
  [`--${key}yt`]: place.tall[1],
});
