type Params = {
  readonly command: string;
  readonly exitCode: number;
  readonly output: string;
};

const MAX_REASON_CHARS = 160;

export const setupFailureLineOf = ({ command, exitCode, output }: Params): string => {
  const lines = output
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
  const last = lines[lines.length - 1] ?? '';
  const reason = last === '' ? '' : `: ${last.slice(0, MAX_REASON_CHARS)}`;
  return `**Setup** The app ran \`${command}\` in this mount before you started and it failed (exit ${exitCode}${reason}). Dependencies may be missing: install from the lockfile yourself.`;
};
