import type { LinkedWorkView } from '../../hooks/useLinkedWork';

type Params = {
  readonly work: LinkedWorkView;
};

export const linkedKeysOf = ({ work }: Params): ReadonlyArray<string> => [
  ...[...work.current, ...work.earlier].map(({ task }) => task.identifier),
  ...work.issues.map((issue) => `#${issue.number}`),
];
