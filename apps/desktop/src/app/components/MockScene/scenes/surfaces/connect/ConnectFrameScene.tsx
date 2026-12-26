import { useEffect, useState } from 'react';
import {
  brandId,
  type IntegrationBinding,
  type IntegrationBindingId,
  type IntegrationCredentialId,
  type IsoDateTime,
} from '@goodboy/types';
import { ConnectTool } from '../../../../../../features/connect/ConnectTool';
import type { ConnectNeed } from '../../../../../../features/connect/connectNeed';
import { useAppStore } from '../../../../../../store';
import type { IntegrationKeyStatus } from '../../../../../../store/slices/integrations/state';
import { seedBoardScene, WORKSPACE_ID } from '../../BoardScene';
import { mockSceneIpc } from '../../mockSceneIpc';
import { PageSheet } from '../../PageSheet';
import { useSceneClicks } from '../../audit/useSceneClicks';
import { useScenePaste } from './useScenePaste';

type Props = {
  readonly answer: () => unknown;
  readonly text: string | null;
  readonly need?: ConnectNeed;
  readonly held?: IntegrationKeyStatus | null;
  readonly labels?: ReadonlyArray<string>;
};

type SeedParams = Pick<Props, 'answer'> & {
  readonly held: IntegrationKeyStatus | null;
};

const NOOP = () => undefined;
const CLICK_MS = 120;
const NO_CLICKS: ReadonlyArray<string> = [];
const CREDENTIAL_ID = brandId<IntegrationCredentialId>({ value: 'scene-gitlab' });
const DAY_MS = 86_400_000;

const bindingOf = (): IntegrationBinding => {
  const at = brandId<IsoDateTime>({ value: new Date().toISOString() });
  return {
    id: brandId<IntegrationBindingId>({ value: 'scene-gitlab-binding' }),
    workspaceId: WORKSPACE_ID,
    projectId: null,
    credentialId: CREDENTIAL_ID,
    createdAt: at,
    updatedAt: at,
    provider: 'gitlab',
    config: {
      userName: 'Platform Lead',
      userId: '7',
      username: 'platform-lead',
      host: 'https://gitlab.com',
      scopes: ['api'],
      endsAt: new Date(Date.now() - DAY_MS).toISOString().slice(0, 10),
    },
  };
};

const seed = ({ answer, held }: SeedParams): void => {
  seedBoardScene();
  mockSceneIpc((command) => {
    if (command === 'gitlab_token_proof') {
      return answer();
    }
    return undefined;
  });
  useAppStore.setState({
    workspaceIntegrations: held === null ? {} : { [WORKSPACE_ID]: [bindingOf()] },
    integrationKeyChecks:
      held === null ? {} : { [CREDENTIAL_ID]: { status: held, checkedAt: Date.now() } },
  });
};

export const ConnectFrameScene = ({
  answer,
  text,
  need = 'read',
  held = null,
  labels = NO_CLICKS,
}: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seed({ answer, held });
    setIsReady(true);
  }, [answer, held]);

  useScenePaste({ isReady, text });
  useSceneClicks({ isReady, labels, selector: 'button', match: 'prefix', intervalMs: CLICK_MS });

  if (!isReady) {
    return null;
  }
  return (
    <main className="flex h-screen overflow-hidden bg-background text-foreground">
      <PageSheet>
        <div className="flex min-w-0 flex-1 flex-col p-default">
          <h1 className="sr-only">Connect GitLab</h1>
          <div className="w-full max-w-[var(--form)]">
            <ConnectTool
              workspaceId={WORKSPACE_ID}
              tool="gitlab"
              need={need}
              onDone={NOOP}
              onClose={NOOP}
            />
          </div>
        </div>
      </PageSheet>
    </main>
  );
};
