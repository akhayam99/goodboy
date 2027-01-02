import { findGrowth, type OwnerException } from '../../../../scripts/check-baselines.mjs';

export type BaselineTexts = Readonly<Record<string, string>>;

type RaisedParams = {
  readonly before: BaselineTexts;
  readonly after: BaselineTexts;
  readonly exceptions: ReadonlyArray<OwnerException>;
};

type Raised = {
  readonly path: string;
  readonly lines: ReadonlyArray<string>;
};

export const raisedBaselinesOf = ({
  before,
  after,
  exceptions,
}: RaisedParams): ReadonlyArray<Raised> =>
  Object.keys(before).flatMap((path) => {
    if (after[path] === undefined || after[path] === before[path]) {
      return [];
    }
    const lines = findGrowth({
      files: [{ path, kind: 'json' }],
      readBase: () => before[path] ?? null,
      readHead: () => after[path] ?? null,
      exceptions,
    });
    return lines.length === 0 ? [] : [{ path, lines }];
  });
