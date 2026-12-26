import type { ConversationLive, ConversationStop } from '../../../../shared/types/conversationStop';
import { NAMES } from '../../../../shared/utils/names';
import { TailClock } from '../../../live-state/TailClock';
import { TailGlyph } from '../../../live-state/TailGlyph';
import { liveSentenceOf } from './liveSentenceOf';

type Props = {
  readonly live: ConversationLive;
  readonly stop: ConversationStop;
};

export const ConversationLiveRow = ({ live, stop }: Props) => {
  const sentence = liveSentenceOf({ live, stop });
  if (sentence === '') {
    return null;
  }
  return (
    <div
      data-chat-live=""
      data-stop-phase={stop.phase}
      className="flex min-h-7 min-w-0 items-center gap-tight text-ui"
    >
      <span className="flex h-5 w-7 shrink-0 items-center justify-center" aria-hidden>
        <TailGlyph state="working" />
      </span>
      <span
        role="status"
        aria-label={NAMES.running}
        className="min-w-0 truncate text-muted-foreground"
      >
        {sentence}
      </span>
      <TailClock
        startedAt={live.startedAt}
        stepAgentId={live.stepAgentId}
        isRunning={stop.phase === 'idle'}
      />
    </div>
  );
};
