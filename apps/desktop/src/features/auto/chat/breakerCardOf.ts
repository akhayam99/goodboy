import type { AutoTreeView } from '../../../store/slices/auto-view/state';

export type BreakerCard = Readonly<{
  title: string;
  lead: string;
  lines: ReadonlyArray<string>;
  hint: string;
  retryLabel: string;
}>;

type Params = {
  readonly view: AutoTreeView;
};

type LineParams = {
  readonly reason: string;
};

const breakerLineOf = ({ reason }: LineParams): string =>
  `${reason.charAt(0).toUpperCase()}${reason.slice(1)}.`;

const TITLE = 'Nothing started';

const LEAD = 'The Lead asked to start agents and the app refused each request.';

const HINT = 'Retry lets the Lead choose again, or write what to change.';

const RETRY_LABEL = 'Retry the request';

export const breakerCardOf = ({ view }: Params): BreakerCard | null => {
  const breaker = view.breaker;
  if (breaker == null || view.tree.phase !== 'blocked') {
    return null;
  }
  return {
    title: TITLE,
    lead: LEAD,
    lines: breaker.reasons.map((reason) => breakerLineOf({ reason })),
    hint: HINT,
    retryLabel: RETRY_LABEL,
  };
};
