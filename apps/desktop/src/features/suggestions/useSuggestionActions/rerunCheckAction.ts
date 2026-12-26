import type { PrCheckRun, ProjectId, WorkspaceId } from '@goodboy/types';
import { NAMES } from '../../../shared/utils/names';
import { checkReruns } from '../../integrations/github/checkReruns';
import type { SessionSuggestion } from '../types';
import type { SuggestionActions } from '.';

type Payload = Extract<SessionSuggestion, { readonly kind: 'rerun-check' }>['payload'];

type Params = {
  readonly payload: Payload;
  readonly workspaceId: WorkspaceId;
  readonly projectId: ProjectId | null;
  readonly checks?: ReadonlyArray<PrCheckRun>;
};

export const rerunCheckAction = ({
  payload,
  workspaceId,
  projectId,
  checks = [],
}: Params): SuggestionActions['primary'] => ({
  label: NAMES.rerunCheck,
  isDisabled: projectId === null,
  failureTitle: `Couldn't rerun ${payload.checkName}`,
  run: async () => {
    if (projectId === null) {
      return;
    }
    await checkReruns.ask({
      url: payload.detailsUrl,
      checks,
      mountId: payload.mountId,
      cwd: payload.cwd,
      workspaceId,
      projectId,
    });
  },
});
