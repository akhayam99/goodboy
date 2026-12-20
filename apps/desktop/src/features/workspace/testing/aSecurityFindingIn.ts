import {
  brandId,
  type IsoDateTime,
  type SecurityFinding,
  type SecurityFindingId,
  type WorkspaceId,
} from '@goodboy/types';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly id: string;
};

export const aSecurityFindingIn = ({ workspaceId, id }: Params): SecurityFinding => ({
  id: brandId<SecurityFindingId>({ value: id }),
  workspaceId,
  subjectKind: 'script',
  subjectId: id,
  secretKind: 'generic-secret',
  fingerprint: id,
  last4: '0000',
  firstSeenAt: brandId<IsoDateTime>({ value: '2026-09-01T00:00:00.000Z' }),
});
