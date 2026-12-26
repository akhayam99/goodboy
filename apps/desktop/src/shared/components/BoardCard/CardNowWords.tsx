import { TruncatedText } from '@goodboy/ui';

type Props = {
  readonly words: string;
  readonly isLive?: boolean;
};

export const CardNowWords = ({ words, isLive = false }: Props) => (
  <TruncatedText
    lines={isLive ? 1 : 4}
    className="min-w-0"
    {...(isLive && { 'data-fleet-phrase': '' })}
  >
    {words}
  </TruncatedText>
);
