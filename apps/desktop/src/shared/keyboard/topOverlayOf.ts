import { OVERLAY_SELECTOR } from './overlaySelector';

type Params = Record<never, never>;

const COVERS = `${OVERLAY_SELECTOR}, dialog[open]`;

const BESIDE_THE_PAGE = '[data-hover-surface], [data-voice-card], [data-voice-miss]';

export const topOverlayOf = ({}: Params): Element | null => {
  if (typeof document === 'undefined') {
    return null;
  }
  const open = [...document.querySelectorAll(COVERS)].filter(
    (overlay) =>
      overlay.closest(BESIDE_THE_PAGE) === null &&
      (overlay.parentElement?.closest(COVERS) ?? null) === null,
  );
  return open.at(-1) ?? null;
};
