import { useMemo } from 'react';
import { PortGroupMenu } from '../../../actions/PortGroupMenu';
import { groupTargetOf } from '../../groupTargetOf';
import type { SessionGroup } from '../../monitorItem';

type Props = {
  readonly group: SessionGroup;
};

export const GroupMenu = ({ group }: Props) => {
  const target = useMemo(() => groupTargetOf({ group }), [group]);
  return <PortGroupMenu target={target} />;
};
