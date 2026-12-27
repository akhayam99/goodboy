import { IMPORT_ID_PREFIX, type SessionImportTool } from '@goodboy/types/session-import';

type Params = {
  readonly runId: string | undefined;
};

const TOOLS: ReadonlyArray<SessionImportTool> = ['claude-code', 'codex'];

export const importToolOfRunId = ({ runId }: Params): SessionImportTool | null =>
  TOOLS.find((tool) => runId?.startsWith(`${IMPORT_ID_PREFIX}${tool}:`) === true) ?? null;
