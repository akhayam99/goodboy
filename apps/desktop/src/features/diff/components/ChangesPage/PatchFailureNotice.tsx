import { ErrorStrip } from '@goodboy/ui';
import type { SessionDiff } from '../../hooks/useSessionDiff';

type Props = {
  readonly diff: Pick<SessionDiff, 'patchError' | 'isRefreshing' | 'refresh'>;
};

export const PatchFailureNotice = ({ diff }: Props) =>
  diff.patchError === null ? null : (
    <ErrorStrip
      labels={['the whole change']}
      error={new Error(diff.patchError)}
      isBusy={diff.isRefreshing}
      onRetry={diff.refresh}
    />
  );
