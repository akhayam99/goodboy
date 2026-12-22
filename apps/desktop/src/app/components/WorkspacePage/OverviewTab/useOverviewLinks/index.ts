import { useMemo } from 'react';
import type { ProjectId, ProviderName, SessionId } from '@goodboy/types';
import { useGoToBoard } from '../../../../hooks/useGoToBoard';
import { openConnection } from '../../../../../features/connections/openConnection';
import { openImpactStudio } from '../../../../../features/impact/openImpactStudio';
import { openWorkspacePage } from '../../../../../features/workspace/openWorkspacePage';
import { projectSectionOf } from '../../../../../features/workspace/projectSection';
import { useAppStore } from '../../../../../store';
import { lensPlace } from '../../../../../store/slices/navigation/canonicalLocation';
import type { IntegrationGlyphProvider } from '../../../../../shared/components/IntegrationGlyph';
import { RULES_LINK_TARGET } from '../rulesLinkTarget';

type ProjectParams = {
  readonly projectId: ProjectId;
};

type SessionParams = {
  readonly sessionId: SessionId;
};

type ProviderParams = {
  readonly provider: ProviderName;
};

type AccountParams = {
  readonly provider: IntegrationGlyphProvider;
};

export type OverviewLinks = {
  readonly openProjects: () => void;
  readonly openProject: (params: ProjectParams) => void;
  readonly openSpend: () => void;
  readonly openProvider: (params: ProviderParams) => void;
  readonly openBoard: () => void;
  readonly openPullRequest: (params: SessionParams) => void;
  readonly openRules: () => void;
  readonly openAccounts: () => void;
  readonly openAccount: (params: AccountParams) => void;
  readonly openAboutYou: () => void;
  readonly openLead: () => void;
  readonly openImpact: () => void;
};

export const useOverviewLinks = (): OverviewLinks => {
  const amendStudio = useAppStore((state) => state.amendStudio);
  const navigate = useAppStore((state) => state.navigate);
  const openBoard = useGoToBoard();
  return useMemo(
    () => ({
      openProjects: () =>
        amendStudio({ studio: { kind: 'workspace', tab: 'projects', section: null } }),
      openProject: ({ projectId }) =>
        navigate({
          studio: {
            kind: 'workspace',
            tab: 'projects',
            section: projectSectionOf({ projectId }),
          },
        }),
      openSpend: () => openImpactStudio({ scope: { kind: 'spend' } }),
      openProvider: ({ provider }) => openImpactStudio({ scope: { kind: 'provider', provider } }),
      openBoard,
      openPullRequest: ({ sessionId }) =>
        navigate({ to: lensPlace({ state: useAppStore.getState(), sessionId, lens: 'pr' }) }),
      openRules: () => amendStudio({ studio: RULES_LINK_TARGET }),
      openAccounts: () => openConnection({ focus: null }),
      openAccount: ({ provider }) => openConnection({ focus: { kind: 'tool', tool: provider } }),
      openAboutYou: () => openWorkspacePage({ section: 'profile' }),
      openLead: () => openWorkspacePage({ section: 'workflows' }),
      openImpact: () => openImpactStudio({ scope: { kind: 'overview' } }),
    }),
    [amendStudio, navigate, openBoard],
  );
};
