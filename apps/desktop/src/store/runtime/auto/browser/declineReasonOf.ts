import { NOT_RESTARTED_REASON, RETIRED_REASON, browserAskOf } from '@goodboy/core/auto';

type Params = {
  readonly request: Readonly<Record<string, unknown>>;
  readonly isRetired: boolean;
};

export const declineReasonOf = ({ request, isRetired }: Params): string => {
  if (browserAskOf({ request })?.isRestarted === true) {
    return NOT_RESTARTED_REASON;
  }
  return isRetired ? RETIRED_REASON : 'declined';
};
