type RefusalParams = {
  readonly env: Readonly<Record<string, string | undefined>>;
};

export const baselineUpdateRefusalOf = ({ env }: RefusalParams): string | null => {
  const isCi = env['CI'] !== undefined && env['CI'] !== '' && env['CI'] !== 'false';
  const isUpdating = env['GOODBOY_UPDATE_BASELINE'] === '1';
  if (!isCi || !isUpdating) {
    return null;
  }
  return 'GOODBOY_UPDATE_BASELINE=1 is refused when CI is set: a baseline is lowered on a branch and reviewed, never rewritten by the build.';
};
