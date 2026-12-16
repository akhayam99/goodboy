import type { ProjectScriptId, SessionId } from '@goodboy/types';

export type ScriptArgs = {
  readonly session: SessionId;
  readonly script: ProjectScriptId;
};
