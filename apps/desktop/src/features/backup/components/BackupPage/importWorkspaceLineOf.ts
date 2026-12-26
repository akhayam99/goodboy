import type { WorkspaceMatch } from '@goodboy/types';

type Params = {
  readonly match: WorkspaceMatch;
  readonly targetId: string | null;
};

export const importWorkspaceLineOf = ({ match, targetId }: Params): string | null => {
  if (targetId === null) {
    return match.isNameOnly ? 'A workspace here has the same name.' : null;
  }
  if (match.hasReplacedSettings && match.hasReplacedRules) {
    return 'Replaces its settings and working rules.';
  }
  if (match.hasReplacedSettings) {
    return 'Replaces its settings.';
  }
  return match.hasReplacedRules ? 'Replaces its working rules.' : null;
};
