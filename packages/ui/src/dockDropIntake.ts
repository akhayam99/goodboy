import type { DockDropZone } from './dockDropZonesOf';
import { dockFlashPane } from './dockFlashPane';
import type { DockIntake } from './dockIntake';
import { dockSuppressNextClick } from './dockSuppressNextClick';

type Params = {
  readonly intake: DockIntake;
  readonly zone: DockDropZone;
  readonly grid: HTMLElement | null;
};

export const dockDropIntake = ({ intake, zone, grid }: Params): void => {
  dockSuppressNextClick();
  const { isOpen, key } = intake;
  void Promise.resolve(intake.onDrop({ target: isOpen ? null : zone.target })).then(() => {
    if (isOpen) {
      dockFlashPane({ grid, key });
    }
  });
};
