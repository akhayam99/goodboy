import type { ReactNode } from 'react';
import { useFitColumns } from '@goodboy/ui';
import { PortRowMenu } from '../../../actions/PortRowMenu';
import { PortStopControl } from '../../../actions/PortStopControl';
import type { PortActionTarget } from '../../../actions/types';

type Props = {
  readonly target: PortActionTarget;
  readonly hasStop?: boolean;
  readonly idleControl?: ReactNode;
};

export const MonitorItemActions = ({ target, hasStop = true, idleControl = null }: Props) => {
  const fit = useFitColumns({});
  const isStopShown = fit.shown.has('stop');
  return (
    <>
      {isStopShown ? (
        <span className="relative z-10 flex justify-end">
          {hasStop ? <PortStopControl target={target} /> : idleControl}
        </span>
      ) : null}
      <span className="row-actions relative z-10 flex justify-center">
        <PortRowMenu target={target} hasStop={isStopShown && hasStop} />
      </span>
    </>
  );
};
