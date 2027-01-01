import type { PublishFailure } from '../../../store/slices/bootstrap/publishProject/publishTypes';
import { REPOSITORY_CREATED } from './repositoryCreated';

type Params = {
  readonly failure: PublishFailure;
  readonly name: string;
  readonly hasCreated: boolean;
};

type ReasonParams = {
  readonly message: string;
};

type Reason = {
  readonly reason: string;
  readonly detail: string | null;
};

export type PublishFailureCopy = {
  readonly title: string;
  readonly body: string;
  readonly detail: string | null;
  readonly canRetry: boolean;
};

const REASON_MAX_CHARS = 200;

const failureReasonOf = ({ message }: ReasonParams): Reason => {
  const reason = message.trim();
  return reason.includes('\n') || reason.length > REASON_MAX_CHARS
    ? { reason: '', detail: reason }
    : { reason, detail: null };
};

export const publishFailureCopyOf = ({ failure, name, hasCreated }: Params): PublishFailureCopy => {
  const { step, message } = failure;
  const { reason, detail } = failureReasonOf({ message });
  const body = [hasCreated ? REPOSITORY_CREATED : '', reason]
    .filter((part) => part !== '')
    .join(' ');
  switch (step) {
    case 'read':
    case 'commit':
      return { title: message, body: '', detail: null, canRetry: true };
    case 'create':
      return { title: 'Creating the repository failed', body: reason, detail, canRetry: true };
    case 'link':
      return { title: 'Linking the repository failed', body, detail, canRetry: true };
    case 'check':
      return failure.remoteUrl === null
        ? { title: message, body: '', detail: null, canRetry: false }
        : { title: 'Checking the repository failed', body, detail, canRetry: true };
    case 'push':
      return { title: 'Publishing main failed', body, detail, canRetry: true };
    case 'head':
    case 'finish':
      return {
        title: `${name} is online. Press Retry to finish.`,
        body: reason,
        detail,
        canRetry: true,
      };
    default: {
      const unreachable: never = step;
      return unreachable;
    }
  }
};
