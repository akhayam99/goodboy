import type { PublishFailure } from '../../../store/slices/bootstrap/publishProject/publishTypes';

type Params = {
  readonly failure: PublishFailure;
  readonly name: string;
};

export type PublishFailureCopy = {
  readonly title: string;
  readonly detail: string | null;
  readonly canRetry: boolean;
};

export const publishFailureCopyOf = ({ failure, name }: Params): PublishFailureCopy => {
  const { step, message: detail } = failure;
  switch (step) {
    case 'read':
    case 'commit':
      return { title: detail, detail: null, canRetry: true };
    case 'create':
      return { title: 'Creating the repository failed', detail, canRetry: true };
    case 'link':
      return { title: 'Linking the repository failed', detail, canRetry: true };
    case 'check':
      return failure.remoteUrl === null
        ? { title: detail, detail: null, canRetry: false }
        : { title: 'Checking the repository failed', detail, canRetry: true };
    case 'push':
      return { title: 'Publishing main failed', detail, canRetry: true };
    case 'head':
    case 'finish':
      return { title: `${name} is online. Press Retry to finish.`, detail, canRetry: true };
    default: {
      const unreachable: never = step;
      return unreachable;
    }
  }
};
