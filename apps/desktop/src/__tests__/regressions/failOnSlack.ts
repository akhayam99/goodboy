type TreeParams = {
  readonly tree: unknown;
  readonly prefix: string;
};

type SlackParams = {
  readonly current: unknown;
  readonly baseline: unknown;
};

const isTree = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const countsOf = ({ tree, prefix }: TreeParams): ReadonlyArray<readonly [string, number]> => {
  if (typeof tree === 'number') {
    return [[prefix, tree]];
  }
  if (!isTree(tree)) {
    return [];
  }
  return Object.entries(tree).flatMap(([key, child]) =>
    countsOf({ tree: child, prefix: prefix === '' ? key : `${prefix} ${key}` }),
  );
};

export const failOnSlack = ({ current, baseline }: SlackParams): void => {
  const measured = new Map(countsOf({ tree: current, prefix: '' }));
  const slack = countsOf({ tree: baseline, prefix: '' }).flatMap(([key, allowed]) => {
    const count = measured.get(key) ?? 0;
    return count < allowed ? [`  - ${key}: ${count} (baseline ${allowed})`] : [];
  });
  if (slack.length > 0) {
    throw new Error(
      `${slack.length} baseline entr${slack.length === 1 ? 'y' : 'ies'} above the real count. ` +
        `A ratchet only falls: lower them with GOODBOY_UPDATE_BASELINE=1 on this guard and ` +
        `commit the lower numbers.\n\n${slack.join('\n')}`,
    );
  }
};
