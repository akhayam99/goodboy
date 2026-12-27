export type AskedAbout = {
  readonly words: string;
  readonly isMessage: boolean;
  readonly workspaceId: string | null;
  readonly askedAt: number;
};

export type AnswerTo = {
  readonly about: AskedAbout | null;
  readonly isPicked: boolean;
};
