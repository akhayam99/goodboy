import { brandId, type ProviderRunId } from '@goodboy/types';
import { IMPORT_ID_PREFIX, type SessionImportTool } from '@goodboy/types/session-import';

type Params = {
  readonly tool: SessionImportTool;
  readonly sourceSessionId: string;
  readonly turn: number;
};

export const importedRunIdOf = ({ tool, sourceSessionId, turn }: Params): ProviderRunId =>
  brandId<ProviderRunId>({ value: `${IMPORT_ID_PREFIX}${tool}:${sourceSessionId}:${turn}` });
