type Params = {
  readonly command: string;
};

export const setupUnfinishedLineOf = ({ command }: Params): string =>
  `**Setup** The app started \`${command}\` in this mount and it did not finish. Dependencies may be missing: install from the lockfile yourself.`;
