import { DropMark } from './DropMark';
import type { DropMarkShape } from './dropMarkShape';

type Props = {
  readonly marks: ReadonlyArray<DropMarkShape>;
  readonly armedId: string | null;
};

export const DropMarks = ({ marks, armedId }: Props) => (
  <>
    {marks.map((mark) => (
      <DropMark key={`${mark.kind}:${mark.id}`} mark={mark} isArmed={mark.id === armedId} />
    ))}
  </>
);
