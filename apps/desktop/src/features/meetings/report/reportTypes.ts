export type ReportAction = Readonly<{
  text: string;
  owner: string | null;
}>;

export type ReportOutput = Readonly<{
  summary: string;
  decisions: ReadonlyArray<string>;
  actions: ReadonlyArray<ReportAction>;
}>;
