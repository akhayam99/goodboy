import { useEffect, useRef } from 'react';
import type { BranchTab } from '../../../../store/slices/navigation/types';
import type { BranchControls } from '../useBranchControls';

type Params = {
  readonly controls: Pick<BranchControls, 'pullRequestControls'>;
  readonly onSelectTab: (tab: BranchTab) => void;
};

export const useFirstTabAfterMerge = ({ controls, onSelectTab }: Params): void => {
  const outcome = controls.pullRequestControls.outcome;
  const isMerged = outcome?.actionId === 'pullRequest.merge';
  const wasMerged = useRef(isMerged);
  useEffect(() => {
    if (isMerged && !wasMerged.current) {
      onSelectTab('pr');
    }
    wasMerged.current = isMerged;
  }, [isMerged, onSelectTab]);
};
