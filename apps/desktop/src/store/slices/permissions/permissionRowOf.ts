import type { UserOrigin } from '@goodboy/core/auto';
import type { AnsweredAsk } from '../../../features/permissions/askBatchOf';
import { heldReasonsOf } from './heldReasonsOf';

type Params = {
  readonly held: ReadonlyArray<AnsweredAsk>;
  readonly reason?: string;
  readonly isNo?: boolean;
};

type PermissionRow = Readonly<{
  rowOrigin: UserOrigin;
  userText?: string;
  isPermissionNo?: boolean;
}>;

export const permissionRowOf = ({ held, reason = '', isNo = false }: Params): PermissionRow => {
  const userText = [...heldReasonsOf({ held }), reason.trim()]
    .filter((words) => words !== '')
    .join('\n');
  return {
    rowOrigin: 'permission',
    ...(userText !== '' && { userText }),
    ...(isNo && held.every((ask) => ask.decision === 'deny') && { isPermissionNo: true }),
  };
};
