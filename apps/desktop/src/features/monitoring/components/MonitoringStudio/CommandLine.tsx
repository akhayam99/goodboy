type Props = {
  readonly args: string;
};

export const CommandLine = ({ args }: Props) => (
  <div role="group" aria-label="Command line" className="relative z-10 min-w-0 px-inset pb-inset">
    <code className="block break-all text-code text-muted-foreground">
      {args === '' ? 'No arguments' : args}
    </code>
  </div>
);
