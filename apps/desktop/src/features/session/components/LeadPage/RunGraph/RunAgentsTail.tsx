import { agentsCountOf } from '../../../work/agentsCountOf';
import { isLeftNotOk } from '../../../work/isLeftNotOk';
import type { WorkEntry } from '../../../work/workTypes';
import { RunFoldButton } from './RunFoldButton';

type Props = {
  readonly entry: Pick<WorkEntry, 'rows'>;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
};

export const RunAgentsTail = ({ entry, isOpen, onToggle }: Props) => {
  const { rows } = entry;
  const wrong = rows.filter((agent) => isLeftNotOk({ agent })).length;
  return (
    <RunFoldButton rows={rows.map(({ row }) => row)} isOpen={isOpen} onToggle={onToggle}>
      <span className="tabular-nums">{agentsCountOf({ entry })}</span>
      {wrong === 0 ? null : <span className="text-danger tabular-nums">{`${wrong} not ok`}</span>}
    </RunFoldButton>
  );
};
