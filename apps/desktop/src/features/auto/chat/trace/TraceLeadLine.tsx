import { TruncatedText } from '@goodboy/ui';
import { TraceGridRow } from './TraceGridRow';

type Props = {
  readonly text: string;
};

export const TraceLeadLine = ({ text }: Props) => (
  <div data-trace-lead="" className="min-w-0">
    <TraceGridRow
      isLineWide
      cells={{
        role: <span className="text-foreground">Lead</span>,
        line: (
          <TruncatedText className="block text-muted-foreground" tooltip={text}>
            {text}
          </TruncatedText>
        ),
      }}
    />
  </div>
);
