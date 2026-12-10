import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { CursorMcpStatus } from './cursorMcpStatus';

export const codexMcpStatus = async (): Promise<CursorMcpStatus> =>
  invokeCommand<CursorMcpStatus>('codex_mcp_status');
