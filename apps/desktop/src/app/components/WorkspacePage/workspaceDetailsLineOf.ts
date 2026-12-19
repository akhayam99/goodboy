import type { Workspace } from '@goodboy/types';
import { AUDIENCE_OPTIONS } from '../../../shared/components/WorkspaceDetailsForm/audienceOptions';
import { joinFacts } from '../../../shared/utils/joinFacts';

type Params = {
  readonly workspace: Pick<Workspace, 'description' | 'audience'>;
};

export const workspaceDetailsLineOf = ({ workspace }: Params): string =>
  joinFacts({
    facts: [
      AUDIENCE_OPTIONS.find((option) => option.value === workspace.audience)?.label,
      workspace.description,
    ],
  });
