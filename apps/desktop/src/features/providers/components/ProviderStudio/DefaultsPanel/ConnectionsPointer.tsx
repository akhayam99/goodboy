import { openConnection } from '../../../../connections/openConnection';
import { SeeAlsoLine } from '../../../../../shared/components/SeeAlsoLine';
import { NAMES } from '../../../../../shared/utils/names';

export const ConnectionsPointer = () => (
  <SeeAlsoLine
    text={`Accounts, usage and which models show in the picker live in ${NAMES.accounts}.`}
    actionLabel={`Open ${NAMES.accounts}`}
    onAction={() => openConnection({ focus: null })}
  />
);
