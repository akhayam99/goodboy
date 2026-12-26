import { pictureUrl } from './pictureUrl';

type Params = {
  readonly name: string;
  readonly widths: readonly number[];
};

export const pictureSet = ({ name, widths }: Params): string =>
  widths.map((width) => `${pictureUrl({ name, width })} ${width}w`).join(', ');
