import type { WorkspaceId } from '@goodboy/types';

type Params<Value> = {
  readonly record: Readonly<Partial<Record<string, Value>>>;
  readonly workspaceId: WorkspaceId;
};

export const withoutWorkspaceKeys = <Value>({
  record,
  workspaceId,
}: Params<Value>): Readonly<Partial<Record<string, Value>>> =>
  Object.fromEntries(
    Object.entries(record).filter(
      ([key]) => key !== workspaceId && !key.startsWith(`${workspaceId}:`),
    ),
  );
