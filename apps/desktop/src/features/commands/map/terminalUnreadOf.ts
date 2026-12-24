type Params = {
  readonly label: string;
};

export const terminalUnreadOf = ({ label }: Params): string =>
  `What the terminal tab ${label} is doing can't be read right now.`;
