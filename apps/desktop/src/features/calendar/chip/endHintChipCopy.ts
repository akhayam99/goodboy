import { TRANSCRIBE_CHIP_COPY } from './transcribeChipCopy';

export const END_HINT_CHIP_COPY = {
  line: `The meeting ended. ${TRANSCRIBE_CHIP_COPY.stopLabel}?`,
} as const;
