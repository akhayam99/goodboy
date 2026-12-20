import { useEffect } from 'react';
import { SETTINGS_WORKSPACE_ID } from '../audit/settingsSeed';
import { seedPolicyScene } from '../providerPolicySeed';
import { WorkspaceSectionScene } from '../surfaces/workspace-page/WorkspaceSectionScene';

const OPEN_DELAY_MS = 400;

const seedProvidersScope = (): void => {
  seedPolicyScene({ workspaceId: SETTINGS_WORKSPACE_ID });
};

export const ProvidersScopeScene = () => {
  useEffect(() => {
    const id = window.setTimeout(() => {
      document
        .querySelector<HTMLButtonElement>(
          'section[aria-label="Providers"] button[aria-haspopup="dialog"]',
        )
        ?.click();
    }, OPEN_DELAY_MS);
    return () => window.clearTimeout(id);
  }, []);
  return <WorkspaceSectionScene section="models" seed={seedProvidersScope} />;
};
