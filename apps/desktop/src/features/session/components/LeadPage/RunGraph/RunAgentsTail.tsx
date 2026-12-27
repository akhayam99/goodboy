import { agentsCountOf } from '../../../work/agentsCountOf';
import { rowConditionOf } from '../../../work/rowConditionOf';
import type { WorkEntry } from '../../../work/workTypes';
import { RunFoldButton } from './RunFoldButton';
import { RunRings } from './RunRings';

type Props = {
  readonly entry: Pick<WorkEntry, 'rows'>;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
};

export const RunAgentsTail = ({ entry, isOpen, onToggle }: Props) => {
  const { rows } = entry;
  const wrong = rows.filter(
    ({ row, isRepaired }) => !isRepaired && rowConditionOf({ row }) === 'notOk',
  ).length;
  return (
    <RunFoldButton isOpen={isOpen} onToggle={onToggle}>
      {isOpen ? null : <RunRings rows={rows.map(({ row }) => row)} />}
      <span className="tabular-nums">{agentsCountOf({ entry })}</span>
      {wrong === 0 ? null : <span className="text-danger tabular-nums">{`${wrong} not ok`}</span>}
    </RunFoldButton>
  );
};
