import { TruncatedText } from '@goodboy/ui';

type Props = {
  readonly text: string;
};

export const TraceLeadLine = ({ text }: Props) => (
  <li data-trace-lead="" className="flex min-w-0 items-center gap-2 pl-7 text-meta">
    <span className="shrink-0 text-foreground">Lead</span>
    <TruncatedText className="min-w-0 flex-1 truncate text-muted-foreground" tooltip={text}>
      {text}
    </TruncatedText>
  </li>
);
