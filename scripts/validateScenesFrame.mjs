export const FRAME_WIDTHS = [1100, 1440, 1920];
export const FRAME_TOLERANCE_PX = 1;
export const FRAME_STAGE_MIN_RATIO = 0.4;
export const FRAME_STAGE_MAX_RATIO = 0.52;
export const FRAME_RAIL_QUERY = '&rail=1';
export const FRAME_CTX_RAIL_QUERY = '&ctx=rail';

export const FRAME_SCENES = [
  { scene: 'overview-full', rail: FRAME_RAIL_QUERY },
  { scene: 'agentlead', rail: FRAME_RAIL_QUERY },
  { scene: 'tasks-rail', rail: null, isBare: true },
  { scene: 'drawer-split-tasks', rail: FRAME_RAIL_QUERY },
  { scene: 'notifications', rail: null },
  { scene: 'frame-studio-workflows', rail: null },
  { scene: 'frame-studio-impact', rail: null },
  { scene: 'frame&view=settings', rail: FRAME_CTX_RAIL_QUERY, isBare: true },
  { scene: 'artifact-states', rail: FRAME_RAIL_QUERY },
  { scene: 'storage-other-tools', rail: FRAME_RAIL_QUERY, isBare: true },
  { scene: 'board-shell', rail: FRAME_RAIL_QUERY, isBare: true },
  { scene: 'chat-room', rail: FRAME_RAIL_QUERY },
  { scene: 'chat-empty-stage', rail: FRAME_RAIL_QUERY },
  { scene: 'frame&view=guide', rail: FRAME_CTX_RAIL_QUERY },
  { scene: 'frame&view=changelog', rail: FRAME_CTX_RAIL_QUERY },
  { scene: 'drawer-split-plan', rail: FRAME_RAIL_QUERY, isBare: true },
  { scene: 'monitoring-ports', rail: null, isBare: true },
  { scene: 'terminal-studio', rail: null, isBare: true },
  { scene: 'agent-running-stop', rail: null, isBare: true },
  { scene: 'branch-commits', rail: null },
  { scene: 'branch-files', rail: null },
  { scene: 'branch-open', rail: null },
  { scene: 'grid-live', rail: null },
  { scene: 'grid-live&places=board', rail: null },
  { scene: 'grid-live&views=2&tools=browser,terminal', rail: null },
  { scene: 'grid-places', rail: null },
  { scene: 'grid-places&cells=@mail,@team', rail: null },
  { scene: 'grid-places&cells=@mail,@chat,@tasks', rail: null },
  { scene: 'grid-places&cells=@calendar,0', rail: null },
];

export const frameSceneVariants = ({ entry }) => {
  const pinned = { sidebar: 'pinned', url: entry.scene };
  if (entry.rail === null) {
    return [pinned];
  }
  return [pinned, { sidebar: 'rail', url: `${entry.scene}${entry.rail}` }];
};

export const frameSceneBaseId = ({ scene }) => scene.split('&')[0];

export const missingFrameScenes = ({ ids, entries = FRAME_SCENES }) => {
  const known = new Set(ids);
  return entries
    .map((entry) => frameSceneBaseId({ scene: entry.scene }))
    .filter((id) => !known.has(id));
};

export const frameProbe = async () => {
  const settle = async () => {
    const settleBy = performance.now() + 3000;
    while (performance.now() < settleBy) {
      const running = document
        .getAnimations()
        .filter(
          (animation) =>
            animation.playState === 'running' &&
            animation.effect?.getComputedTiming().iterations !== Infinity,
        );
      if (running.length === 0) {
        break;
      }
      await Promise.race([
        Promise.allSettled(running.map((animation) => animation.finished)),
        new Promise((resolvePromise) => setTimeout(resolvePromise, 200)),
      ]);
    }
  };
  await settle();
  const box = (element) => {
    if (element === null || element === undefined) {
      return null;
    }
    const rect = element.getBoundingClientRect();
    return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
  };
  const isScrollClipped = (element, sheet, axis) => {
    for (
      let node = element.parentElement;
      node !== null && node !== sheet;
      node = node.parentElement
    ) {
      const style = getComputedStyle(node);
      const overflow = axis === 'x' ? style.overflowX : style.overflowY;
      const isScroller = overflow === 'auto' || overflow === 'scroll';
      const isOverflowing =
        axis === 'x' ? node.scrollWidth > node.clientWidth : node.scrollHeight > node.clientHeight;
      if (isScroller && isOverflowing) {
        return true;
      }
    }
    return false;
  };
  const drawerElement = document.querySelector('[data-container="drawer"]');
  const sheetElement = document.querySelector('[data-container="page"]');
  const isOnTop = (element) => {
    const rect = element.getBoundingClientRect();
    const top = document.elementFromPoint(
      Math.min(rect.left + 4, window.innerWidth - 1),
      (rect.top + rect.bottom) / 2,
    );
    return top !== null && (element.contains(top) || top.contains(element));
  };
  const firstShown = (selector, scope, isTopRequired = true) =>
    [...document.querySelectorAll(selector)].find(
      (element) =>
        element.closest(
          isTopRequired
            ? '.invisible, [inert], [hidden], [aria-hidden="true"]'
            : '.invisible, [hidden], [aria-hidden="true"]',
        ) === null &&
        element.getBoundingClientRect().width > 0 &&
        (scope === null || scope.contains(element)) &&
        (!isTopRequired || isOnTop(element)),
    ) ?? null;
  const locate = (isTopRequired) => {
    const detailScope = document.querySelector('[data-studio-detail]');
    const title =
      (detailScope === null ? null : firstShown('h1', detailScope, isTopRequired)) ??
      firstShown('h1', sheetElement, isTopRequired);
    return {
      titleElement: title,
      headElement: title === null ? null : title.closest('[data-slot="page-head"]'),
    };
  };
  const locateDeadline = performance.now() + 1500;
  let located = locate(true);
  while (located.titleElement === null && performance.now() < locateDeadline) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    located = locate(true);
  }
  await settle();
  located = locate(true);
  if (located.titleElement === null) {
    located = locate(false);
  }
  const { titleElement, headElement } = located;
  const bodyElement = document.querySelector('[data-slot="pane-body"]');
  const railElement = document.querySelector('aside[style*="grid-area: left"]');
  const composerElement = document.querySelector(
    '[data-prompt-field="message"], [data-slot="conversation-composer"]',
  );
  const stageElement = document.querySelector('[data-chat-stage]');
  const detailElement =
    stageElement?.closest('[data-studio-detail]') ??
    document.querySelector('[data-studio-detail]') ??
    sheetElement ??
    document.body;
  const sheet = box(sheetElement);
  const slots = [...document.querySelectorAll('[data-slot]')]
    .filter((element) => sheetElement !== null && sheetElement.contains(element))
    .filter((element) => element.closest('[data-dropdown-portal]') === null)
    .map((element) => ({
      name: element.dataset.slot,
      isClipped: isScrollClipped(element, sheetElement, 'y'),
      isClippedX: isScrollClipped(element, sheetElement, 'x'),
      ...box(element),
    }))
    .filter((slot) => slot.right - slot.left > 0 && slot.bottom - slot.top > 0);
  const contentEdge = (column) => {
    const padding = parseFloat(getComputedStyle(column).paddingLeft);
    if (padding > 0) {
      return column.getBoundingClientRect().left + padding;
    }
    const inner = [...column.querySelectorAll('[data-page-column]')].find(
      (nested) => nested.getBoundingClientRect().width > 0,
    );
    return inner === undefined ? column.getBoundingClientRect().left : contentEdge(inner);
  };
  const bodyColumn =
    bodyElement === null
      ? null
      : ([...bodyElement.querySelectorAll('[data-page-column]')].find(
          (column) => column.getBoundingClientRect().width > 0,
        ) ?? null);
  const bodyChild = bodyColumn === null ? null : box(bodyColumn);
  if (bodyChild !== null) {
    bodyChild.left = contentEdge(bodyColumn);
  }
  return {
    hasSheet: sheetElement !== null,
    sheet,
    head: box(headElement),
    title: box(titleElement),
    bodyChild,
    rail: box(railElement),
    drawer: box(drawerElement),
    strayDrawers: [...document.querySelectorAll('[data-container="drawer"]')].filter((drawer) => {
      const aside = drawer.closest('aside');
      const page = aside?.parentElement?.querySelector(':scope > [data-container="page"]') ?? null;
      if (page === null || page.contains(drawer)) {
        return true;
      }
      const isPushing = aside.getAttribute('data-drawer-mode') === 'push';
      return isPushing && drawer.getBoundingClientRect().left < page.getBoundingClientRect().right;
    }).length,
    composer: box(composerElement),
    stage: box(stageElement),
    detail: box(detailElement),
    slots,
  };
};

const round = (value) => Math.round(value * 10) / 10;

const centreY = (rect) => (rect.top + rect.bottom) / 2;

const centreX = (rect) => (rect.left + rect.right) / 2;

const overlaps = ({ first, second }) =>
  first.left < second.right - FRAME_TOLERANCE_PX &&
  second.left < first.right - FRAME_TOLERANCE_PX &&
  first.top < second.bottom - FRAME_TOLERANCE_PX &&
  second.top < first.bottom - FRAME_TOLERANCE_PX;

export const frameFailures = ({
  scene,
  width,
  sidebar,
  measured,
  tolerance = FRAME_TOLERANCE_PX,
  isBare = false,
}) => {
  const failures = [];
  const fail = (rule, detail) => failures.push({ scene, width, sidebar, rule, ...detail });
  if (!isBare && measured.title === null) {
    fail('rule 1', {
      check: 'the scene shows an h1 to align',
      head: measured.head === null ? null : round(measured.head.left),
      title: measured.title === null ? null : round(measured.title.left),
      body: measured.bodyChild === null ? null : round(measured.bodyChild.left),
    });
  }
  if (measured.title !== null) {
    const lefts = [(measured.head ?? measured.title).left];
    if (measured.bodyChild !== null) {
      lefts.push(measured.bodyChild.left);
    }
    const spread = Math.max(...lefts) - Math.min(...lefts);
    if (spread > tolerance) {
      fail('rule 1', {
        check: 'the page head, or the h1 without one, and the first body child share one left edge',
        head: measured.head === null ? null : round(measured.head.left),
        title: round(measured.title.left),
        body: measured.bodyChild === null ? null : round(measured.bodyChild.left),
      });
    }
  }
  if (!measured.hasSheet) {
    fail('sheet', { check: 'no data-container="page" in the scene' });
    return failures;
  }
  const { sheet } = measured;
  const outside = measured.slots.filter((slot) => {
    const isOutsideX =
      !slot.isClippedX &&
      (slot.left < sheet.left - tolerance || slot.right > sheet.right + tolerance);
    const isOutsideY =
      !slot.isClipped &&
      (slot.top < sheet.top - tolerance || slot.bottom > sheet.bottom + tolerance);
    return isOutsideX || isOutsideY;
  });
  if (outside.length > 0) {
    fail('slots inside the sheet', {
      check: 'every data-slot lies inside the sheet',
      slots: outside.slice(0, 5).map((slot) => ({
        name: slot.name,
        left: round(slot.left),
        right: round(slot.right),
        top: round(slot.top),
        bottom: round(slot.bottom),
      })),
    });
  }
  if (measured.rail !== null && measured.head !== null) {
    if (overlaps({ first: measured.rail, second: measured.head })) {
      fail('rail over head', {
        check: 'no rail rect overlaps the page head',
        rail: round(measured.rail.right),
        head: round(measured.head.left),
      });
    }
  }
  if (measured.composer !== null && measured.composer.bottom > sheet.bottom + tolerance) {
    fail('composer', {
      check: 'composer bottom lies inside the sheet',
      over: round(measured.composer.bottom - sheet.bottom),
    });
  }
  if (measured.strayDrawers > 0) {
    fail('drawer container', {
      check: 'a drawer container stands beside its own page container, never inside or over it',
      drawers: measured.strayDrawers,
    });
  }
  if (measured.stage !== null && measured.detail !== null) {
    const driftX = Math.abs(centreX(measured.stage) - centreX(measured.detail));
    const height = measured.detail.bottom - measured.detail.top;
    const ratio = (centreY(measured.stage) - measured.detail.top) / height;
    const isRatioOff = ratio < FRAME_STAGE_MIN_RATIO || ratio > FRAME_STAGE_MAX_RATIO;
    if (driftX > tolerance || isRatioOff) {
      fail('chat empty stage', {
        check: 'stage centre sits on the detail centre in x and at 40 to 52 percent in y',
        driftX: round(driftX),
        ratio: round(ratio * 100) / 100,
      });
    }
  }
  return failures;
};
