import { cn } from '@goodboy/ui';
import { AgentWorking } from '../AgentWorking';

type Props = {
  readonly said: string;
  readonly pendingWords: string;
  readonly isWorking: boolean;
};

export const WordsBody = ({ said, pendingWords, isWorking }: Props) => (
  <div className="flex min-w-0 flex-col gap-default">
    <p
      data-voice-words=""
      className={cn(
        'line-clamp-3 text-prose',
        isWorking ? 'text-faint-foreground' : 'text-foreground',
      )}
    >
      <span>{said}</span>
      {pendingWords === '' ? null : (
        <span data-voice-unsure="" className="text-faint-foreground">
          {said === '' ? pendingWords : ` ${pendingWords}`}
        </span>
      )}
    </p>
    {isWorking ? <AgentWorking label={null} /> : null}
  </div>
);
