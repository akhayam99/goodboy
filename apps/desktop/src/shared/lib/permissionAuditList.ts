import { brandId } from '@goodboy/types';
import type {
  PermissionDecisionOutcome,
  PermissionDecisionSource,
  ProviderRunId,
  SessionId,
} from '@goodboy/types';
import { invokeCommand } from './invokeCommand';

type RawPermissionAuditRow = {
  readonly id: string;
  readonly runId: string;
  readonly sessionId: string;
  readonly toolName: string;
  readonly inputJson: string;
  readonly decision: string;
  readonly decidedBy: string;
  readonly decidedAt: string;
};

export type RecentDecision = {
  readonly id: string;
  readonly sessionId: SessionId;
  readonly runId: ProviderRunId;
  readonly decidedBy: PermissionDecisionSource;
  readonly toolName: string;
  readonly input: unknown;
  readonly decision: PermissionDecisionOutcome;
  readonly decidedAt: string;
};

type InputParams = {
  readonly json: string;
};

const parsedInput = ({ json }: InputParams): unknown => {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
};

type ListParams = {
  readonly sessionIds: ReadonlyArray<SessionId>;
};

export const invokePermissionAuditList = async ({
  sessionIds,
}: ListParams): Promise<ReadonlyArray<RecentDecision>> => {
  const rows = await invokeCommand<RawPermissionAuditRow[]>('permission_audit_list', {
    sessionIds,
  });
  return rows.map((row) => ({
    id: row.id,
    sessionId: brandId<SessionId>({ value: row.sessionId }),
    runId: brandId<ProviderRunId>({ value: row.runId }),
    decidedBy: row.decidedBy === 'rule' || row.decidedBy === 'default' ? row.decidedBy : 'user',
    toolName: row.toolName,
    input: parsedInput({ json: row.inputJson }),
    decision: row.decision === 'deny' ? 'deny' : 'allow',
    decidedAt: row.decidedAt,
  }));
};
