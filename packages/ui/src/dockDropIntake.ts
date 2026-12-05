import type { DockDropZone } from './dockDropZonesOf';
import { dockFlashPane } from './dockFlashPane';
import type { DockIntake } from './dockIntake';
import { dockSuppressNextClick } from './dockSuppressNextClick';

type NoteParams = {
  readonly text: string;
};

type Params = {
  readonly intake: DockIntake;
  readonly zone: DockDropZone;
  readonly grid: HTMLElement | null;
  readonly isLayoutCurrent: boolean;
  readonly announce: (params: NoteParams) => void;
};

export const dockDropIntake = ({ intake, zone, grid, isLayoutCurrent, announce }: Params): void => {
  dockSuppressNextClick();
  const { isOpen, key } = intake;
  if (!isLayoutCurrent) {
    announce({ text: `${intake.title} did not open. The dock changed while you dragged.` });
    return;
  }
  void Promise.resolve(intake.onDrop({ target: isOpen ? null : zone.target })).then(() => {
    if (isOpen) {
      dockFlashPane({ grid, key });
    }
  });
};
