export const DEFAULT_REM_PX = 15;

export const rootRemPx = (): number => {
  if (typeof document === 'undefined') {
    return DEFAULT_REM_PX;
  }
  const px = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  return Number.isFinite(px) && px > 0 ? px : DEFAULT_REM_PX;
};
