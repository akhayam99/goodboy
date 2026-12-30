import { Button, Tooltip } from '@goodboy/ui';

type Props = {
  readonly text: string;
  readonly fullText: string;
  readonly look: 'word' | 'fact';
  readonly onOpen: () => void;
};

export const TeamAsideLink = ({ text, fullText, look, onOpen }: Props) => (
  <Tooltip content={text === fullText ? undefined : fullText}>
    <Button
      variant={look}
      size="word"
      aria-label={`Open ${fullText}`}
      onClick={onOpen}
      className="break-all rounded-sm text-left align-baseline decoration-1"
    >
      {text}
    </Button>
  </Tooltip>
);
