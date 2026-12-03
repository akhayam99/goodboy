type Params = {
  readonly env: Readonly<Record<string, string | undefined>>;
};

export const shouldWriteNamesLock = ({ env }: Params): boolean =>
  env.GOODBOY_UPDATE_NAMES_LOCK === '1';
