import { isReportedError } from './reportedError';

type Params = {
  readonly error: unknown;
};

export const throwUntold = ({ error }: Params): void => {
  if (!isReportedError(error)) {
    throw error;
  }
};
