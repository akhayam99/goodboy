import type { ConversationLive, ConversationStop } from '../../../../shared/types/conversationStop';
import { useKeptPlace } from '../../../decisions/decisionSurfaces';
import { NAMES } from '../../../../shared/utils/names';
import { TailClock } from '../../../live-state/TailClock';
import { TailGlyph } from '../../../live-state/TailGlyph';
import { liveSentenceOf } from './liveSentenceOf';

type Props = {
  readonly live: ConversationLive | null;
  readonly stop: ConversationStop | null;
};

export const ConversationLiveRow = ({ live, stop }: Props) => {
  const sentence = live === null || stop === null ? '' : liveSentenceOf({ live, stop });
  const isPlaceKept = useKeptPlace({ place: 'chat-live', isShown: sentence !== '' });
  if (live === null || stop === null || sentence === '') {
    return isPlaceKept ? <div aria-hidden className="min-h-7" /> : null;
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
