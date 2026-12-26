import { useEffect, useState } from 'react';
import { FirstLaunch } from '../../../../../features/onboarding/OnboardingWizard/FirstLaunch';
import { applyDocumentTheme } from '../../../../../shared/lib/theme';
import { clickWhenThere } from './clickWhenThere';
import {
  SETTLED_MOTION,
  seedWizardScene,
  type WizardSceneAgents,
  type WizardSceneCode,
  type WizardSceneWorkspace,
} from './wizardSceneSeed';

export type WizardSceneState =
  | 'agents-looking'
  | 'agents-several'
  | 'agents-none'
  | 'agents-install'
  | 'agents-signin'
  | 'agents-error'
  | 'code-found'
  | 'code-many'
  | 'code-nothing'
  | 'first-task'
  | 'first-explain'
  | 'first-gitlab';

type Props = {
  readonly state: WizardSceneState;
  readonly theme: 'dark' | 'light';
};

type SceneSetup = {
  readonly agents: WizardSceneAgents;
  readonly ws?: WizardSceneWorkspace;
  readonly code?: WizardSceneCode;
  readonly hasLinear?: boolean;
  readonly press?: string;
};

const SETUP: Readonly<Record<WizardSceneState, SceneSetup>> = {
  'agents-looking': { agents: 'looking' },
  'agents-several': { agents: 'several' },
  'agents-none': { agents: 'none' },
  'agents-install': { agents: 'none', press: 'Codex' },
  'agents-signin': { agents: 'signin', press: 'Codex' },
  'agents-error': { agents: 'error', press: 'Codex' },
  'code-found': { agents: 'ready' },
  'code-many': { agents: 'ready', code: 'many' },
  'code-nothing': { agents: 'ready', code: 'nothing' },
  'first-task': { agents: 'ready', ws: 'repo', hasLinear: true, press: 'Retried webhooks' },
  'first-explain': { agents: 'ready', ws: 'repo', press: 'Explain how acme-web works' },
  'first-gitlab': { agents: 'ready', ws: 'repo', press: 'Connect GitLab' },
};

type Seeded = ReturnType<typeof seedWizardScene>;

export const WizardStepScene = ({ state, theme }: Props) => {
  const [seeded, setSeeded] = useState<Seeded | null>(null);

  useEffect(() => {
    applyDocumentTheme({ theme });
    const { agents, ws = 'none', code = 'found', hasLinear = false } = SETUP[state];
    setSeeded(seedWizardScene({ agents, ws, code, hasLinear }));
  }, [state, theme]);

  useEffect(() => {
    const name = SETUP[state].press;
    return seeded === null || name === undefined ? undefined : clickWhenThere({ name });
  }, [seeded, state]);

  if (seeded === null) {
    return null;
  }
  return (
    <>
      <style>{SETTLED_MOTION}</style>
      <FirstLaunch workspaceId={seeded.workspace?.id ?? null} onClose={() => undefined} />
    </>
  );
};
