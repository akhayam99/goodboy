import type { AutoArtifactLedgerRow } from '@goodboy/db';
import type { AutoSentChange, AutoTreeView } from '../../store/slices/auto-view/state';

type Params = {
  readonly view: AutoTreeView;
  readonly row: AutoArtifactLedgerRow;
};

export const sentAboutPlanOf = ({ view, row }: Params): AutoSentChange | null => {
  const sent = view.sentChange ?? null;
  return sent?.artifactId === row.artifact.artifactId && sent.revision === row.revision
    ? sent
    : null;
};
