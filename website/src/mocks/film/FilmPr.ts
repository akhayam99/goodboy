export type FilmPr = {
  readonly lane: 'web' | 'pay';
  readonly repo: string;
  readonly stack: string;
  readonly branch: string;
  readonly number: string;
  readonly title: string;
  readonly changes: number;
};
