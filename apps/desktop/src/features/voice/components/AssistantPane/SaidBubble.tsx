import { HeardText } from '@goodboy/ui';

type Props = {
  readonly said: string;
  readonly pendingWords: string;
};

export const SaidBubble = ({ said, pendingWords }: Props) => (
  <p className="flex w-fit min-w-0 max-w-[min(36rem,calc(100%-6rem))] rounded-frame bg-muted px-3 py-2 text-prose text-foreground">
    <HeardText firm={said} unsure={pendingWords} />
  </p>
);
