import type { MountId, SessionId } from '@goodboy/types';
import type { ItemFacts } from '../../../actions/kinds/item';
import type { MountActionTarget, ObjectMenuTrigger } from '../../../actions/types';
import { useObjectMenuTrigger } from '../../../actions/useObjectMenuTrigger';
import { useMountMenuTarget } from '../useMountMenuTarget';

type Params = {
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
  readonly anchorKey: string;
  readonly fallback?: ItemFacts;
};

type MountRowMenu = ObjectMenuTrigger & {
  readonly target: MountActionTarget | null;
};

export const useMountRowMenu = ({
  sessionId,
  mountId,
  anchorKey,
  fallback,
}: Params): MountRowMenu => {
  const target = useMountMenuTarget({ sessionId, mountId });
  const { onContextMenu, onKeyDown } = useObjectMenuTrigger({
    target: target ?? (fallback === undefined ? null : { kind: 'item', facts: fallback }),
    anchorKey,
  });
  return { target, onContextMenu, onKeyDown };
};
