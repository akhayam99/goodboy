import { ListeningBody } from './ListeningBody';
import { NoteLine } from './NoteLine';

type Props = {
  readonly said: string;
  readonly pendingWords: string;
  readonly note: string | null;
};

export const WordsBody = ({ said, pendingWords, note }: Props) => (
  <div className="flex min-w-0 flex-col gap-default">
    {said === '' && pendingWords === '' ? (
      <ListeningBody />
    ) : (
      <p data-voice-words="" className="line-clamp-3 text-prose text-foreground">
        <span>{said}</span>
        {pendingWords === '' ? null : (
          <span data-voice-unsure="" className="text-faint-foreground">
            {said === '' ? pendingWords : ` ${pendingWords}`}
          </span>
        )}
      </p>
    )}
    {note === null ? null : <NoteLine text={note} />}
  </div>
);
