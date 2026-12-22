import type { DropMarkShape } from '@goodboy/ui/drop-marks';
import type { PinDropTarget } from './pinDropTarget';

type Params = {
  readonly hover: PinDropTarget | null;
};

export type PinMarks = {
  readonly marks: ReadonlyArray<DropMarkShape>;
  readonly armedId: string | null;
};

export const pinMarksOf = ({ hover }: Params): PinMarks => {
  if (hover === null) {
    return { marks: [], armedId: null };
  }
  if (hover.kind === 'place') {
    return {
      marks: [{ kind: 'insert', id: hover.id, rect: hover.line, wash: null }],
      armedId: null,
    };
  }
  return { marks: [{ kind: 'landing', id: hover.id, rect: hover.landing }], armedId: hover.id };
};
