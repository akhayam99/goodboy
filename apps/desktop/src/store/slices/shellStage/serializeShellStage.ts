import { paneToolsOf, type PaneNode } from '@goodboy/ui';
import { paneIsGridOf } from '@goodboy/ui/pane-grid';

type Params = {
  readonly tree: PaneNode | null;
};

export const serializeShellStage = ({ tree }: Params): string => {
  const isStage = paneIsGridOf({ tree });
  const hasGuests = isStage && paneToolsOf({ tree }).length > 0;
  return JSON.stringify({
    v: hasGuests ? 2 : 1,
    tree: isStage ? tree : null,
  });
};
