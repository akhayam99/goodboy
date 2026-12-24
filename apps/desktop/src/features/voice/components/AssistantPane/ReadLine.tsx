import { readLineOf } from '../../loop/readLineOf';

type Props = {
  readonly tools: ReadonlyArray<string>;
};

export const ReadLine = ({ tools }: Props) => (
  <p data-assistant-read="" className="min-w-0 text-meta text-muted-foreground">
    {readLineOf({ tools })}
  </p>
);
