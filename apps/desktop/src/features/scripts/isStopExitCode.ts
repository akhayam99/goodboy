const CTRL_C = 130;
const TERMINATED = 143;
const WINDOWS_CTRL_C = 0xc000013a;

const STOP_EXIT_CODES: ReadonlyArray<number> = [
  CTRL_C,
  TERMINATED,
  WINDOWS_CTRL_C,
  WINDOWS_CTRL_C | 0,
];

type Params = {
  readonly exitCode: number;
};

export const isStopExitCode = ({ exitCode }: Params): boolean => STOP_EXIT_CODES.includes(exitCode);
