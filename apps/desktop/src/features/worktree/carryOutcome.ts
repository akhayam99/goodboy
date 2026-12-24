type CarryStatus =
  | 'copied'
  | 'skipped-exists'
  | 'skipped-not-ignored'
  | 'skipped-large'
  | 'skipped-missing'
  | 'skipped-unsafe';

export type CarryOutcome = {
  readonly path: string;
  readonly status: CarryStatus;
  readonly isSecret: boolean;
  readonly keptOut: ReadonlyArray<string>;
};
