type Params = {
  readonly isWindows: boolean;
};

type QueryProgram = {
  readonly typed: string;
  readonly bare: string;
};

const ON_WINDOWS: QueryProgram = { typed: 'goodboy', bare: 'goodboy' };

const ON_MACOS_AND_LINUX: QueryProgram = { typed: '"$GOODBOY_BIN"', bare: '$GOODBOY_BIN' };

export const queryProgramOf = ({ isWindows }: Params): QueryProgram =>
  isWindows ? ON_WINDOWS : ON_MACOS_AND_LINUX;
