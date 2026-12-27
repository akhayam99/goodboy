import type { IsoDateTime } from '@goodboy/types';
import type { SessionImportTool } from '@goodboy/types/session-import';

export type ImportedRole = 'user' | 'assistant';

export type ImportedMessage = {
  readonly role: ImportedRole;
  readonly text: string;
  readonly at: IsoDateTime | null;
};

export type ImportedConversation = {
  readonly tool: SessionImportTool;
  readonly sourceSessionId: string;
  readonly title: string;
  readonly cwd: string | null;
  readonly gitBranch: string | null;
  readonly startedAt: IsoDateTime | null;
  readonly endedAt: IsoDateTime | null;
  readonly messages: ReadonlyArray<ImportedMessage>;
  readonly olderLeftOut: number;
  readonly unreadableLines: number;
  readonly hiddenSecrets: number;
};

export type SessionImportRefusal = 'not-session' | 'no-messages';

export type SessionImportOutcome =
  | { readonly status: 'ready'; readonly conversation: ImportedConversation }
  | { readonly status: 'refused'; readonly reason: SessionImportRefusal };

export type SecretRange = {
  readonly start: number;
  readonly end: number;
  readonly label: string;
};

export type SessionLineMessage = ImportedMessage & {
  readonly lineId: string | null;
  readonly source: 'main' | 'fallback';
};

export type SessionLineTitle = {
  readonly rank: 1 | 2 | 3;
  readonly text: string;
};

export type SessionLine = {
  readonly isIdentifying: boolean;
  readonly sourceSessionId: string | null;
  readonly cwd: string | null;
  readonly gitBranch: string | null;
  readonly title: SessionLineTitle | null;
  readonly message: SessionLineMessage | null;
};
