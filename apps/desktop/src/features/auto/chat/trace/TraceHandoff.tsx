import { TruncatedText } from '@goodboy/ui';

type Props = {
  readonly to: string;
  readonly text: string;
};

export const TraceHandoff = ({ to, text }: Props) => (
  <li
    data-trace-handoff=""
    className="flex min-w-0 items-center gap-2 pl-8 text-meta text-faint-foreground"
  >
    <span className="shrink-0">{`to ${to}`}</span>
    <TruncatedText className="min-w-0 flex-1 truncate text-muted-foreground" tooltip={text}>
      {text}
    </TruncatedText>
  </li>
);
