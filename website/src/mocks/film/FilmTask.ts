import type { BrandId } from '../../components/BrandIcons';

export type FilmTask = {
  readonly ref: string;
  readonly title: string;
  readonly source: BrandId;
  readonly age: string;
  readonly isPicked: boolean;
};
