import { useState } from 'react';
import type { RequestVerdict } from '../../../requestVerdictOf';

type Props = {
  readonly verdict: RequestVerdict;
};

export const VerdictStatus = ({ verdict }: Props) => {
  const [spoken, setSpoken] = useState(verdict);
  if (spoken.kind !== verdict.kind) {
    setSpoken(verdict);
  }
  return (
    <span role="status" className="sr-only">
      {spoken.long}
    </span>
  );
};
