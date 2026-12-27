import type { IsoDateTime, TurnEvent } from '@goodboy/types';
import { importedRunIdOf } from './importedRunIdOf';
import { importToolLabelOf } from './importToolLabelOf';
import { SESSION_IMPORT_LIMITS } from './sessionImportLimits';
import { splitText } from './splitText';
import type { ImportedConversation } from './types';

type Params = {
  readonly conversation: ImportedConversation;
  readonly importedAt: IsoDateTime;
};

const BLOCK_GAP = '\n\n';

export const importedTurnEventsOf = ({
  conversation,
  importedAt,
}: Params): ReadonlyArray<TurnEvent> => {
  const { tool, sourceSessionId, messages } = conversation;
  let at = conversation.startedAt ?? importedAt;
  let turn = 0;
  let hasReply = false;
  const runId = () => importedRunIdOf({ tool, sourceSessionId, turn });
  const events: TurnEvent[] = [
    {
      kind: 'decision_note',
      runId: runId(),
      message: `Imported from ${importToolLabelOf({ tool })}. The agent gets the recent part with your next message.`,
      at,
    },
  ];
  for (const message of messages) {
    if (message.role === 'user') {
      if (turn > 0) {
        events.push({ kind: 'done', runId: runId(), at });
      }
      at = message.at ?? at;
      turn += 1;
      hasReply = false;
      events.push({ kind: 'user_text', runId: runId(), text: message.text, at });
      continue;
    }
    at = message.at ?? at;
    turn = Math.max(turn, 1);
    const text = hasReply ? `${BLOCK_GAP}${message.text}` : message.text;
    for (const delta of splitText({ text, maxChars: SESSION_IMPORT_LIMITS.eventChars })) {
      events.push({ kind: 'assistant_text', runId: runId(), delta, at });
    }
    hasReply = true;
  }
  events.push({ kind: 'done', runId: runId(), at });
  return events;
};
