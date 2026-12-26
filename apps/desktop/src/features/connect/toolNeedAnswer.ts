import type { SessionId } from '@goodboy/types';
import type { IntegrationGlyphProvider } from '../../shared/components/IntegrationGlyph';
import { invokeCommand } from '../../shared/lib/invokeCommand';

type Params = {
  readonly sessionId: SessionId;
  readonly tool: IntegrationGlyphProvider;
  readonly ids: ReadonlyArray<string>;
  readonly isConnected: boolean;
};

export const toolNeedAnswer = ({
  sessionId,
  tool,
  ids,
  isConnected,
}: Params): Promise<ReadonlyArray<string>> =>
  invokeCommand<ReadonlyArray<string>>('tool_need_answer', { sessionId, tool, ids, isConnected });
