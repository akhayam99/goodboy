type Params = {
  readonly titleSource: string | undefined;
  readonly content: string;
  readonly taskTitle: string;
};

export const titleTextOf = ({ titleSource, content, taskTitle }: Params): string =>
  titleSource === '' ? taskTitle : (titleSource ?? content);
