import { useEffect, useState } from 'react';
import { WorkflowsPanel } from '../../../../../features/workflows/components/WorkflowsPanel';
import { applyDocumentTheme } from '../../../../../shared/lib/theme';
import { useAppStore } from '../../../../../store';
import {
  FLOW_SESSION,
  OVERRIDES,
  PRESETS,
  PROVIDERS,
  WORKSPACE,
  WORKSPACE_ID,
} from '../flow-audit/fixtures';

type Props = {
  readonly theme: 'dark' | 'light';
  readonly hasPlanRun: boolean;
  readonly preferredLanguage?: string;
};

export const WorkflowsEveryRunScene = ({ theme, hasPlanRun, preferredLanguage }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    applyDocumentTheme({ theme });
    useAppStore.setState({
      workspaces: [WORKSPACE],
      currentWorkspaceId: WORKSPACE_ID,
      providers: PROVIDERS,
      workspaceOverrides: {
        [WORKSPACE_ID]: {
          ...OVERRIDES,
          roleModels: {
            reviewer: { providerId: 'anthropic', model: 'claude-opus-5-5', effort: 'high' },
          },
        },
      },
      sessions: hasPlanRun ? [FLOW_SESSION] : [],
      phaseTemplates: { [WORKSPACE_ID]: PRESETS },
      stepLibrary: { [WORKSPACE_ID]: [] },
      workflowStudioView: 'every',
      workspaceValues:
        preferredLanguage === undefined
          ? {}
          : { [WORKSPACE_ID]: { 'session.language': preferredLanguage } },
      loadWorkspaceValue: async () => preferredLanguage ?? null,
      loadPhaseTemplates: async () => undefined,
      loadStepLibrary: async () => undefined,
    });
    setIsReady(true);
  }, [theme, hasPlanRun, preferredLanguage]);

  if (!isReady) {
    return null;
  }

  return <WorkflowsPanel workspaceId={WORKSPACE_ID} />;
};
