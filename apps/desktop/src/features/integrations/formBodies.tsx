import type { ComponentType } from 'react';
import type { WorkspaceId, WorkspaceIntegrationProvider } from '@goodboy/types';
import { ToolFormBody } from './ToolFormBody';

type FormBodyProps = {
  readonly workspaceId: WorkspaceId;
  readonly shouldAutoFocus?: boolean;
};

type BodyParams = {
  readonly tool: WorkspaceIntegrationProvider;
};

const bodyOf = ({ tool }: BodyParams): ComponentType<FormBodyProps> => {
  const Body = ({ workspaceId, shouldAutoFocus = false }: FormBodyProps) => (
    <ToolFormBody tool={tool} workspaceId={workspaceId} shouldAutoFocus={shouldAutoFocus} />
  );
  return Body;
};

export const FORM_BODIES: Readonly<
  Record<WorkspaceIntegrationProvider, ComponentType<FormBodyProps>>
> = {
  linear: bodyOf({ tool: 'linear' }),
  sentry: bodyOf({ tool: 'sentry' }),
  gitlab: bodyOf({ tool: 'gitlab' }),
  jira: bodyOf({ tool: 'jira' }),
  bitbucket: bodyOf({ tool: 'bitbucket' }),
  slack: bodyOf({ tool: 'slack' }),
};
