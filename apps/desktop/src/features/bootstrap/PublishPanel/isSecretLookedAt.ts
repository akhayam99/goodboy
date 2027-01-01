import type { HistorySecret, LookedAt } from '../../../shared/lib/folderPublish/publishPlan';

type Params = {
  readonly secret: HistorySecret;
  readonly lookedAt: ReadonlyArray<LookedAt>;
};

export const isSecretLookedAt = ({ secret, lookedAt }: Params): boolean => {
  const blobs = new Set(
    lookedAt.filter(({ path }) => path === secret.path).flatMap((seen) => seen.blobs),
  );
  return secret.versions.every(({ blob }) => blobs.has(blob));
};
