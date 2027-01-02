export const HEADER_LINE_SCENES = ['browser-console', 'fixcomments-list'];
export const HEADER_LINE_WIDTHS = [1100, 1440, 1920];
export const HEADER_LINE_TOLERANCE_PX = 1;
export const HEADER_LINE_DOWN_PX = 24;
export const HEADER_LINE_READY = '[data-drawer-header-row]';

export const headerLineProbe = () => {
  const isShown = (element) => {
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  };
  const firstShown = (selector) => [...document.querySelectorAll(selector)].find(isShown) ?? null;
  const row = firstShown('[data-drawer-header-row]');
  const drawer = row?.closest('[data-container]') ?? null;
  const head = firstShown('[data-slot="page-head"], [data-slot="pane-title-row"]');
  const page = head?.closest('[data-container="page"]') ?? null;
  const topOf = (element) => element.getBoundingClientRect().top + element.clientTop;
  const centreOf = (element) => {
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const top = box.top + (Number.parseFloat(style.paddingTop) || 0);
    return (top + box.bottom - (Number.parseFloat(style.paddingBottom) || 0)) / 2;
  };
  return {
    drawer: row === null || drawer === null ? null : centreOf(row) - topOf(drawer),
    page: head === null || page === null ? null : head.getBoundingClientRect().top - topOf(page),
  };
};

const round = (value) => Math.round(value * 10) / 10;

export const headerLineFailures = ({
  scene,
  width,
  measured,
  tolerance = HEADER_LINE_TOLERANCE_PX,
}) => {
  const missing = ['drawer', 'page'].filter((name) => measured[name] === null);
  if (missing.length > 0) {
    return [{ scene, width, check: 'the page head and the drawer header are on screen', missing }];
  }
  const isOff = (value) => Math.abs(value - HEADER_LINE_DOWN_PX) > tolerance;
  return [
    ...(isOff(measured.drawer)
      ? [
          {
            scene,
            width,
            check: `the controls of a drawer header are centred ${HEADER_LINE_DOWN_PX} pixels down`,
            found: round(measured.drawer),
          },
        ]
      : []),
    ...(isOff(measured.page)
      ? [
          {
            scene,
            width,
            check: `a page head starts ${HEADER_LINE_DOWN_PX} pixels below its page`,
            found: round(measured.page),
          },
        ]
      : []),
  ];
};
