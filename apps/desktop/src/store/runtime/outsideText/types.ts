export type OutsideText = {
  readonly source: string;
  readonly text: string;
  readonly isDraft?: boolean;
};

export type OutsideGoal = {
  readonly own: string;
  readonly texts: ReadonlyArray<OutsideText>;
};
