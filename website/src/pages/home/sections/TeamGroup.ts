export type TeamGroup = {
  readonly title: string;
  readonly agents: readonly {
    readonly name: string;
    readonly job: string;
  }[];
};
