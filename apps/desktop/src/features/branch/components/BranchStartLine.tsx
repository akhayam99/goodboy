import { joinFacts } from '../../../shared/utils/joinFacts';
import type { BranchStart } from '../hooks/useBranchStart';

type Props = {
  readonly start: BranchStart;
};

export const BranchStartLine = ({ start }: Props) => (
  <span data-branch-start-line={start.step.state}>
    {joinFacts({ facts: [start.line.word, start.line.distance, start.line.check?.word] })}
  </span>
);
