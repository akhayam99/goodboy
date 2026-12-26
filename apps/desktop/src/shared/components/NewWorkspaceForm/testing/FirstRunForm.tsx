import type { ComponentProps } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { NewWorkspaceBody } from '../NewWorkspaceBody';
import { useNewWorkspace } from '../useNewWorkspace';

type CreatedParams = {
  readonly workspaceId: WorkspaceId;
};

type Props = Pick<ComponentProps<typeof NewWorkspaceBody>, 'error' | 'onBack'> & {
  readonly onCreated?: (params: CreatedParams) => void;
};

export const FirstRunForm = ({ onCreated, onBack, error }: Props) => (
  <NewWorkspaceBody
    model={useNewWorkspace({ mode: 'first-run', onCreated })}
    label="Your code"
    onBack={onBack}
    error={error}
  />
);
