import { useEffect, useState } from 'react';
import type { BranchTab } from '../../../../../../store/slices/navigation/types';
import { WorkspaceFrame } from '../../audit/WorkspaceFrame';
import { SESSION } from '../../resolveSeed';
import { seedFixingPush, type FixingPushKind } from './fixingPushSeed';

type Props = {
  readonly kind: FixingPushKind;
  readonly tab?: BranchTab;
  readonly isOverview?: boolean;
};

export const FixingPushScene = ({ kind, tab = 'comments', isOverview = false }: Props) => {
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    seedFixingPush({ kind, tab, isOverview });
    setIsReady(true);
  }, [kind, tab, isOverview]);
  return isReady ? <WorkspaceFrame session={SESSION} /> : null;
};
