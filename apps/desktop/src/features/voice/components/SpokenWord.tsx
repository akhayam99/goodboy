import { ICON_SIZE } from '@goodboy/ui';
import { Microphone } from '@goodboy/ui/icons';

type Props = {
  readonly word: string;
};

export const SpokenWord = ({ word }: Props) => (
  <span
    data-spoken-word=""
    className="inline-flex shrink-0 items-center gap-1 text-meta text-faint-foreground"
  >
    <span role="img" aria-label="Say" className="inline-flex">
      <Microphone size={ICON_SIZE.row} aria-hidden />
    </span>
    “{word}”
  </span>
);
