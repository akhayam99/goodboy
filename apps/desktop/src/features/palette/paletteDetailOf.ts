import type { OpenPaletteParams } from './paletteModeTypes';

type Params = {
  readonly event: Event;
};

export const paletteDetailOf = ({ event }: Params): OpenPaletteParams => {
  if (
    !(event instanceof CustomEvent) ||
    typeof event.detail !== 'object' ||
    event.detail === null
  ) {
    return {};
  }
  const detail: Partial<Record<'mode' | 'query', unknown>> = event.detail;
  return {
    ...(detail.mode === 'commands' || detail.mode === 'search' ? { mode: detail.mode } : {}),
    ...(typeof detail.query === 'string' ? { query: detail.query } : {}),
  };
};
