import type { RequestVerdict } from '../../../requestVerdictOf';

type Props = {
  readonly verdict: RequestVerdict;
};

export const VerdictStatus = ({ verdict }: Props) => (
  <span role="status" className="sr-only">
    {verdict.spoken}
  </span>
);
