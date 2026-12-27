import { Button } from '@goodboy/ui';

type Failure = Readonly<{
  text: string;
  retry: () => void;
}>;

type Props = {
  readonly failures: ReadonlyArray<Failure>;
};

export const ReadFailures = ({ failures }: Props) =>
  failures.map(({ text, retry }) => (
    <p key={text} className="flex min-w-0 items-center gap-tight text-ui text-muted-foreground">
      <span className="min-w-0">{text}</span>
      <Button size="sm" variant="quiet" aria-label={`Retry. ${text}`} onClick={retry}>
        Retry
      </Button>
    </p>
  ));
