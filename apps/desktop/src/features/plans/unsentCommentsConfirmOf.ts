import type { PlanPrimary } from './planPrimaryOf';

export type UnsentCommentsConfirm = Readonly<{
  title: string;
  description: string;
  confirmLabel: string;
}>;

type Params = Readonly<{
  primary: Pick<PlanPrimary, 'kind'>;
  count: number;
}>;

export const unsentCommentsConfirmOf = ({
  primary,
  count,
}: Params): UnsentCommentsConfirm | null => {
  if (count === 0 || primary.kind !== 'run') {
    return null;
  }
  const isOne = count === 1;
  return {
    title: isOne ? 'Run without your comment?' : `Run without your ${count} comments?`,
    description: isOne
      ? 'The run starts without it. It stays on the plan as Not sent.'
      : 'The run starts without them. They stay on the plan as Not sent.',
    confirmLabel: 'Run anyway',
  };
};
