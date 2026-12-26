import { MAIL_FAILURE_KINDS, type MailFailureKind } from '@goodboy/types';
import { toCommandError } from '../../shared/lib/invokeCommand';

type Params = {
  readonly error: unknown;
};

type MailFailure = {
  readonly kind: MailFailureKind;
  readonly message: string;
};

export const mailFailureOf = ({ error }: Params): MailFailure => {
  const failure = toCommandError(error);
  return {
    kind: MAIL_FAILURE_KINDS.find((kind) => kind === failure.kind) ?? 'failed',
    message: failure.message,
  };
};
