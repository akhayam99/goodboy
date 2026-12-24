import { cn } from '@goodboy/ui';
import { AgentWorking } from '../AgentWorking';
import { ListeningBody } from './ListeningBody';
import { NoteLine } from './NoteLine';

type Props = {
  readonly said: string;
  readonly pendingWords: string;
  readonly note: string | null;
  readonly isWorking: boolean;
};

export const WordsBody = ({ said, pendingWords, note, isWorking }: Props) => (
  <div className="flex min-w-0 flex-col gap-default">
    {said === '' && pendingWords === '' && !isWorking ? (
      <ListeningBody />
    ) : (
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
    )}
    {note === null ? null : <NoteLine text={note} />}
    {isWorking ? <AgentWorking label={null} /> : null}
  </div>
);
