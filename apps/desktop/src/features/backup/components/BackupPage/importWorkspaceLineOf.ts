import { NEW_WORKSPACE_PERMISSION_MODE, type WorkspaceMatch } from '@goodboy/types';
import { newSessionsLineOf } from '../../../../shared/copy/newSessionsLineOf';

type Params = {
  readonly match: WorkspaceMatch;
  readonly targetId: string | null;
};

export const importWorkspaceLineOf = ({ match, targetId }: Params): string | null => {
  if (targetId === null) {
    const line = newSessionsLineOf({ mode: NEW_WORKSPACE_PERMISSION_MODE });
    return match.isNameOnly ? `A workspace here has the same name. ${line}` : line;
  }
  if (match.hasReplacedSettings && match.hasReplacedRules) {
    return 'Replaces its settings and working rules.';
  }
  if (match.hasReplacedSettings) {
    return 'Replaces its settings.';
  }
  return match.hasReplacedRules ? 'Replaces its working rules.' : null;
};
