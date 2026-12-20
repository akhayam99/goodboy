import { useMemo } from 'react';
import { useGoToBoard } from '../../../../hooks/useGoToBoard';
import { openConnection } from '../../../../../features/connections/openConnection';
import { openImpactStudio } from '../../../../../features/impact/openImpactStudio';
import { openWorkspacePage } from '../../../../../features/workspace/openWorkspacePage';
import { useAppStore } from '../../../../../store';
import { RULES_LINK_TARGET } from '../rulesLinkTarget';

export type OverviewLinks = {
  readonly openProjects: () => void;
  readonly openSpend: () => void;
  readonly openBoard: () => void;
  readonly openRules: () => void;
  readonly openAccounts: () => void;
  readonly openAboutYou: () => void;
  readonly openImpact: () => void;
};

export const useOverviewLinks = (): OverviewLinks => {
  const amendStudio = useAppStore((state) => state.amendStudio);
  const openBoard = useGoToBoard();
  return useMemo(
    () => ({
      openProjects: () =>
        amendStudio({ studio: { kind: 'workspace', tab: 'projects', section: null } }),
      openSpend: () => openImpactStudio({ scope: { kind: 'spend' } }),
      openBoard,
      openRules: () => amendStudio({ studio: RULES_LINK_TARGET }),
      openAccounts: () => openConnection({ focus: null }),
      openAboutYou: () => openWorkspacePage({ section: 'profile' }),
      openImpact: () => openImpactStudio({ scope: { kind: 'overview' } }),
    }),
    [amendStudio, openBoard],
  );
};
