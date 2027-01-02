export const TITLE_BAND_SCENES = [
  'board',
  'c06-agent-transcript',
  'branch-comments',
  'branch-checks',
  'c12-tasks-all',
  'meetings-list',
  'meeting-transcript',
];
export const TITLE_BAND_WIDTHS = [1100, 1440];
export const TITLE_BAND_READY = '[data-page-header]';
export const TITLE_BAND_TOP_PX = 24;
export const TITLE_BAND_ROW_PX = 32;
export const TITLE_BAND_BELOW_PX = { title: 32, section: 16 };
export const TITLE_BAND_LINE_PX = { least: 16, most: 24 };
export const TITLE_BAND_TAB_ROW_PX = 36;
export const TITLE_BAND_TOOLBAR_PX = 36;
export const TITLE_BAND_BACK_PX = 24;
export const TITLE_BAND_TABS_GAP_PX = 8;
export const TITLE_BAND_TOLERANCE_PX = 0.5;

export const titleBandProbe = () => {
  const header = document.querySelector('[data-page-header]');
  const block = header?.querySelector('[data-slot="pane-title-block"]') ?? null;
  if (header === null || header === undefined || block === null) {
    return null;
  }
  const style = getComputedStyle(header);
  const pad = (side) => Number.parseFloat(style.getPropertyValue(`padding-${side}`)) || 0;
  const heightOf = (element) => element.getBoundingClientRect().height;
  const row = block.querySelector('[data-slot="pane-title-row"]');
  const back = header.querySelector('[data-slot="page-head"] [data-slot="back"]');
  return {
    height: heightOf(header),
    back: back === null ? 0 : heightOf(back.parentElement),
    rhythm: header.getAttribute('data-rhythm') ?? 'title',
    isUnderTrail: header.hasAttribute('data-under-trail'),
    top: pad('top'),
    row: row === null ? 0 : heightOf(row),
    lines: [...block.children].filter((line) => line !== row && heightOf(line) > 0).map(heightOf),
    bottom: pad('bottom'),
    tabs: [...header.querySelectorAll('[data-slot="page-tabs"]')].map(heightOf),
    toolbars: [...header.querySelectorAll('[data-slot="pane-toolbar"]')]
      .filter((toolbar) => toolbar.childNodes.length > 0)
      .map(heightOf),
    isPinned: header.hasAttribute('data-pinned'),
  };
};

const round = (value) => Math.round(value * 10) / 10;

export const titleBandFailures = ({
  scene,
  width,
  measured,
  tolerance = TITLE_BAND_TOLERANCE_PX,
}) => {
  if (measured === null) {
    return [{ scene, width, check: 'the page header and its title row are on screen' }];
  }
  const isOff = (height, expected) => Math.abs(height - expected) > tolerance;
  const { least, most } = TITLE_BAND_LINE_PX;
  const isLineOff = (height) => height < least - tolerance || height > most + tolerance;
  const top = measured.isUnderTrail ? 0 : TITLE_BAND_TOP_PX;
  const below = TITLE_BAND_BELOW_PX[measured.rhythm];
  const padding = measured.isPinned ? 0 : measured.top + measured.bottom;
  const parts = [measured.back, measured.row, ...measured.lines, ...measured.toolbars];
  const tabs = measured.tabs.map((height) => height + TITLE_BAND_TABS_GAP_PX);
  const total = [...parts, ...tabs].reduce((sum, height) => sum + height, padding);
  const rules = [
    {
      isBroken: !measured.isPinned && isOff(measured.top, top),
      check: `the title starts ${top} pixels down`,
      found: [measured.top],
    },
    {
      isBroken: isOff(measured.row, TITLE_BAND_ROW_PX),
      check: `the title row is ${TITLE_BAND_ROW_PX} pixels`,
      found: [measured.row],
    },
    {
      isBroken: measured.lines.some(isLineOff),
      check: `a line under the title is ${least} to ${most} pixels`,
      found: measured.lines,
    },
    {
      isBroken: !measured.isPinned && isOff(measured.bottom, below),
      check: `the band of a ${measured.rhythm} page ends ${below} pixels under it`,
      found: [measured.bottom],
    },
    {
      isBroken: measured.toolbars.some((height) => isOff(height, TITLE_BAND_TOOLBAR_PX)),
      check: `a toolbar row is ${TITLE_BAND_TOOLBAR_PX} pixels`,
      found: measured.toolbars,
    },
    {
      isBroken: measured.tabs.some((height) => isOff(height, TITLE_BAND_TAB_ROW_PX)),
      check: `a tab row is ${TITLE_BAND_TAB_ROW_PX} pixels`,
      found: measured.tabs,
    },
    {
      isBroken: measured.back > 0 && isOff(measured.back, TITLE_BAND_BACK_PX),
      check: `a back row is ${TITLE_BAND_BACK_PX} pixels`,
      found: [measured.back],
    },
    {
      isBroken: isOff(measured.height, total),
      check: 'the header is as tall as its parts',
      found: [measured.height, total],
    },
  ];
  return rules
    .filter(({ isBroken }) => isBroken)
    .map(({ check, found }) => ({ scene, width, check, found: found.map(round) }));
};

export const runTitleBand = async ({ send, only, measure, open, run }) => {
  for (const scene of only === undefined || only === 'title-band' ? TITLE_BAND_SCENES : []) {
    await measure({
      scene,
      task: async () => {
        const failures = [];
        for (const width of TITLE_BAND_WIDTHS) {
          await open({ send, scene, width, zoom: 1, readySelector: TITLE_BAND_READY });
          const measured = await run(send, titleBandProbe, null);
          failures.push(...titleBandFailures({ scene, width, measured }));
        }
        console.log(`${scene}: ${TITLE_BAND_WIDTHS.length} widths, ${failures.length} band drifts`);
        return { failures, wraps: 0 };
      },
    });
  }
};
