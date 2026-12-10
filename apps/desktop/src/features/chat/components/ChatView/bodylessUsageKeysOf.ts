import type { ProviderRunId } from '@goodboy/types';
import type { ConversationRow } from '../../utils/conversationRows';
import { isAssistantTextBlank } from '../../utils/isAssistantTextBlank';
import type { TurnFooterInfo } from '../../utils/turnOutcome';

type Params = {
  readonly rows: ReadonlyArray<ConversationRow>;
  readonly footers?: ReadonlyMap<ProviderRunId, TurnFooterInfo> | undefined;
};

type RowParams = {
  readonly row: ConversationRow;
};

const isBoundary = ({ row }: RowParams): boolean =>
  row.kind === 'item' &&
  (row.item.kind === 'user_text' ||
    row.item.kind === 'handoff' ||
    row.item.kind === 'auto_delivery' ||
    row.item.kind === 'oq_answer');

const isBodyRow = ({ row }: RowParams): boolean =>
  row.kind === 'item' && row.item.kind !== 'tool_call' && row.item.kind !== 'file_edit';

const isDone = ({ row }: RowParams): boolean => row.kind === 'item' && row.item.kind === 'done';

export const bodylessUsageKeysOf = ({ rows, footers }: Params): ReadonlySet<string> => {
  const keys = new Set<string>();
  let hasBody = false;
  for (const row of rows) {
    if (isBoundary({ row })) {
      hasBody = false;
      continue;
    }
    if (row.kind === 'item' && row.item.kind === 'usage') {
      const outcome = footers?.get(row.item.runId)?.outcome ?? 'done';
      if (!hasBody && outcome === 'done') {
        keys.add(row.key);
      }
      hasBody = false;
      continue;
    }
    if (isDone({ row })) {
      continue;
    }
    if (row.kind === 'item' && row.item.kind === 'assistant_text') {
      hasBody = hasBody || !isAssistantTextBlank({ text: row.item.text });
      continue;
    }
    hasBody = hasBody || isBodyRow({ row });
  }
  return keys;
};
