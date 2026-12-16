import type { DropMarkShape } from '@goodboy/ui/drop-marks';
import type { TerminalShellDropTarget } from './terminalShellDropTarget';

type Params = {
  readonly targets: ReadonlyArray<TerminalShellDropTarget>;
  readonly hover: TerminalShellDropTarget | null;
  readonly isTorn: boolean;
  readonly isPreview: boolean;
};

export type TerminalShellMarks = {
  readonly marks: ReadonlyArray<DropMarkShape>;
  readonly armedId: string | null;
};

export const terminalShellMarksOf = ({
  targets,
  hover,
  isTorn,
  isPreview,
}: Params): TerminalShellMarks => {
  const quiet = (isTorn ? targets : []).flatMap((target): ReadonlyArray<DropMarkShape> =>
    target.kind === 'edge'
      ? [
          {
            kind: 'edge',
            id: target.id,
            side: target.side === 'right' ? 'right' : 'bottom',
            rect: target.bar,
          },
        ]
      : [],
  );
  if (hover === null) {
    return { marks: quiet, armedId: null };
  }
  if (hover.kind === 'strip') {
    return {
      marks: [...quiet, { kind: 'insert', id: hover.id, rect: hover.line, wash: hover.wash }],
      armedId: null,
    };
  }
  if (isPreview) {
    return { marks: [{ kind: 'landing', id: hover.id, rect: hover.landing }], armedId: hover.id };
  }
  return { marks: quiet, armedId: hover.id };
};
