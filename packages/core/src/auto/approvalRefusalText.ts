import type { ApprovalOnWordRefusal } from './approvalOnWordOf';

type Params = {
  readonly reason: ApprovalOnWordRefusal;
};

const APPROVAL_REFUSAL_TEXT = {
  unknown_plan: 'The plan was not approved: that id is not an active plan of this conversation.',
  stale_revision:
    'The plan was not approved: a newer version exists. Cite the latest version and the latest message of the user.',
  no_message: 'The plan was not approved: the message id you cited is not one the app knows.',
  not_owner_message:
    'The plan was not approved: the message you cited was not written by the user.',
  older_than_revision:
    'The plan was not approved: the message you cited was written before that version was ready.',
  not_latest_message:
    'The plan was not approved: the user wrote again after the message you cited. Read their last message and decide again.',
  not_read_yet:
    'The plan was not approved: the message you cited has not reached you yet. Wait for your next turn.',
} as const satisfies Record<ApprovalOnWordRefusal, string>;

export const approvalRefusalTextOf = ({ reason }: Params): string => APPROVAL_REFUSAL_TEXT[reason];
