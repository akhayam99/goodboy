import type { ResolveFailureCause } from '@goodboy/types';
import type { TurnFailureReason } from '../types';

type Params = Readonly<{
  failureReason: TurnFailureReason | null;
  isCopyMissing: boolean;
}>;

export const resolveFailureCauseOf = ({
  failureReason,
  isCopyMissing,
}: Params): ResolveFailureCause => {
  if (isCopyMissing) {
    return 'copy_missing';
  }
  return failureReason === 'app_error' ? 'app_error' : 'provider_error';
};
