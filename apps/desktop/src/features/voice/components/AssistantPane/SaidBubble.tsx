import { DecodingText } from '@goodboy/ui';

type Props = {
  readonly said: string;
  readonly pendingWords: number;
  readonly isFinal: boolean;
  readonly isVoiced: boolean;
};

export const SaidBubble = ({ said, pendingWords, isFinal, isVoiced }: Props) => (
  <p className="flex w-fit min-w-0 max-w-[min(36rem,calc(100%-6rem))] rounded-frame bg-muted px-3 py-2 text-prose text-foreground">
    <DecodingText
      committed={said}
      pendingCount={pendingWords}
      isFinal={isFinal}
      isVoiced={isVoiced}
    />
  </p>
);
