import { useEffect, useState } from 'react';
import type { WorkspaceIntegrationProvider } from '@goodboy/types';
import { ConnectTool } from '../../../../../../features/connect/ConnectTool';
import type { ConnectNeed } from '../../../../../../features/connect/connectNeed';
import { integrationLabel } from '../../../../../../shared/utils/integrationLabel';
import { useAppStore } from '../../../../../../store';
import { seedBoardScene, WORKSPACE_ID } from '../../BoardScene';
import { mockSceneIpc } from '../../mockSceneIpc';
import { PageSheet } from '../../PageSheet';
import { TOOL_FRAME_ANSWERS } from './toolFrameAnswers';
import { useScenePaste } from './useScenePaste';

type Props = {
  readonly tool: WorkspaceIntegrationProvider;
  readonly need?: ConnectNeed;
  readonly hasPaste?: boolean;
};

type FillParams = {
  readonly label: string;
  readonly value: string;
};

const NOOP = () => undefined;
const STAND_IN = 'stand-in-key';
const FILL_MS = 60;
const JIRA_FIELDS: ReadonlyArray<FillParams> = [
  { label: 'Site', value: 'harborline.atlassian.net' },
  { label: 'Email', value: 'robin@harborline.dev' },
];

const fill = ({ label, value }: FillParams): boolean => {
  const name = [...document.querySelectorAll('label')].find((node) => node.textContent === label);
  const field = name === undefined ? null : document.getElementById(name.htmlFor);
  if (!(field instanceof HTMLInputElement)) {
    return false;
  }
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, value);
  field.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
};

const press = (): boolean => {
  const button = [...document.querySelectorAll('button')].find(
    (node) => node.textContent?.startsWith('Check with harborline') === true && !node.disabled,
  );
  button?.click();
  return button !== undefined;
};

export const ToolFrameScene = ({ tool, need = 'read', hasPaste = false }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedBoardScene();
    mockSceneIpc((command) => TOOL_FRAME_ANSWERS[command]);
    useAppStore.setState({ workspaceIntegrations: {}, integrationCredentials: [] });
    setIsReady(true);
  }, []);

  useScenePaste({ isReady, text: hasPaste ? STAND_IN : null });

  useEffect(() => {
    if (!isReady || tool !== 'jira') {
      return;
    }
    const timer = window.setInterval(() => {
      if (press()) {
        window.clearInterval(timer);
        return;
      }
      JIRA_FIELDS.forEach(fill);
    }, FILL_MS);
    return () => window.clearInterval(timer);
  }, [isReady, tool]);

  if (!isReady) {
    return null;
  }
  return (
    <main className="flex h-screen overflow-hidden bg-background text-foreground">
      <PageSheet>
        <div className="flex min-w-0 flex-1 flex-col p-default">
          <h1 className="sr-only">Connect {integrationLabel({ provider: tool })}</h1>
          <div className="w-full max-w-[var(--form)]">
            <ConnectTool
              workspaceId={WORKSPACE_ID}
              tool={tool}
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
