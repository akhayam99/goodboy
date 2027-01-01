import type { HeldKey, HistorySecret } from '../../../shared/lib/folderPublish/publishPlan';

type Params = {
  readonly secret: HistorySecret;
};

export const heldKeyOf = ({ secret }: Params): HeldKey | null =>
  secret.versions.find(({ held }) => held !== null)?.held ?? null;
