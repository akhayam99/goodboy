import { OPEN_COMMAND_PALETTE_EVENT } from '../onboarding/openCommandPaletteEvent';
import type { OpenPaletteParams } from './paletteModeTypes';

export const requestPalette = ({ mode, query }: OpenPaletteParams): void => {
  window.dispatchEvent(
    new CustomEvent<OpenPaletteParams>(OPEN_COMMAND_PALETTE_EVENT, {
      detail: {
        ...(mode === undefined ? {} : { mode }),
        ...(query === undefined ? {} : { query }),
      },
    }),
  );
};
