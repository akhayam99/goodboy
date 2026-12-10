import { TruncatedText } from '@goodboy/ui';
import { plainTextOf } from '../plainTextOf';
import { shortPathsOf } from '../shortPathsOf';
import type { TraceIncoming } from './traceTypes';

type Props = {
  readonly incoming: TraceIncoming;
};

export const TraceIncomingLine = ({ incoming }: Props) => {
  const text = plainTextOf({ text: incoming.text });
  if (text === null) {
    return null;
  }
  const from = incoming.from === '' ? 'from the previous step:' : `from step ${incoming.from}:`;
  return (
    <p data-trace-incoming="" className="flex min-w-0 gap-1 text-meta">
      <span className="shrink-0 text-faint-foreground">{from}</span>
      <TruncatedText className="min-w-0 flex-1 text-muted-foreground" tooltip={text}>
        {shortPathsOf({ text })}
      </TruncatedText>
    </p>
  );
};
