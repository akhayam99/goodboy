import type { SessionId, WorkspaceId } from '@goodboy/types';
import type { IntegrationGlyphProvider } from '../../../shared/components/IntegrationGlyph';

export type ToolNeed = {
  readonly tool: IntegrationGlyphProvider;
  readonly workspaceId: WorkspaceId;
  readonly isReading: boolean;
  readonly ids: ReadonlyArray<string>;
  readonly isOpen: boolean;
  readonly failure: string | null;
};

export type ToolNeedsState = {
  readonly toolNeeds: Readonly<Record<SessionId, ReadonlyArray<ToolNeed>>>;
};

export const toolNeedsInitialState: ToolNeedsState = {
  toolNeeds: {},
};
