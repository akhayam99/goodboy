import type { HistorySecret } from '../../../shared/lib/folderPublish/publishPlan';

type Params = {
  readonly secret: HistorySecret;
};

export const isKeyCommitted = ({ secret }: Params): boolean =>
  secret.versions.some(({ held, commit }) => held !== null && commit !== null);
