import { invokeCommand } from '../../../shared/lib/invokeCommand';

export type CursorMcpServer = {
  readonly name: string;
  readonly state: string;
  readonly isAuthNeeded: boolean;
  readonly canLogin: boolean;
};

export type CursorMcpReason =
  'no_folder' | 'not_installed' | 'spawn_failed' | 'timed_out' | 'exited';

export type CursorMcpStatus = {
  readonly servers: ReadonlyArray<CursorMcpServer>;
  readonly reason: CursorMcpReason | null;
};

type Params = {
  readonly repoPath: string;
};

export const cursorMcpStatus = async ({ repoPath }: Params): Promise<CursorMcpStatus> =>
  invokeCommand<CursorMcpStatus>('cursor_mcp_status', { repoPath });
