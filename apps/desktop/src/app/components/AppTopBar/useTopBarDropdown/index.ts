import { useDropdown } from '@goodboy/ui';

const PANEL_WIDTH = 360;
const PANEL_MAX_HEIGHT = 480;

export const useTopBarDropdown = () =>
  useDropdown({
    align: 'end',
    width: 'w-90',
    expectedWidth: PANEL_WIDTH,
    expectedHeight: PANEL_MAX_HEIGHT,
  });
