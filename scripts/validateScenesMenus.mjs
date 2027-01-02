export const MENU_MIN_ROWS = 2;
export const MENU_SCENE_TRIES = 2;
export const MENU_SCENE_WIDTH = 1440;
export const MENU_SCENE_SETTLE_MS = 100;
export const MENU_PROBE_PARAMS = {
  openMs: 1500,
  closeMs: 800,
  bootMs: 15_000,
  perKind: 3,
  maxTriggers: 60,
  budgetMs: 40_000,
  maxRounds: 3,
  minRows: MENU_MIN_ROWS,
};

export const menuRowsProbe = async ({
  openMs,
  closeMs,
  bootMs,
  perKind,
  maxTriggers,
  budgetMs,
  maxRounds,
  minRows,
}) => {
  const pausePage = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
  const startedAt = performance.now();
  const isDrawn = (element) => {
    const rect = element.getBoundingClientRect();
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      element.disabled !== true &&
      element.closest('[inert]') === null
    );
  };
  const labelOf = (element) =>
    (element.getAttribute('aria-label') ?? (element.textContent ?? '').trim()).trim();
  const kindOf = (element) =>
    `${element.className}|${labelOf(element).split(/\s+/).slice(0, 2).join(' ')}`;
  const currentMenus = () => [...document.querySelectorAll('[role="menu"]')];
  const hasExpandedTrigger = () =>
    document.querySelector('[aria-haspopup="menu"][aria-expanded="true"]') !== null;
  const pressEscape = () =>
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }),
    );
  const rowsIn = (menus) =>
    new Set(
      menus.flatMap((menu) => [
        ...menu.querySelectorAll(
          '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]',
        ),
      ]),
    ).size;

  const isPainted = (element) => {
    const { backgroundColor, backgroundImage } = getComputedStyle(element);
    const isClear = ['', 'transparent', 'rgba(0, 0, 0, 0)'].includes(backgroundColor);
    return !isClear || !['', 'none'].includes(backgroundImage);
  };
  const isContent = (element) => {
    const rect = element.getBoundingClientRect();
    return (
      rect.width > 1 &&
      rect.height > 1 &&
      ((element.childNodes.length === 0 && isPainted(element)) ||
        element.matches('svg, img, canvas, video, button, input, textarea') ||
        [...element.childNodes].some(
          (node) => node.nodeType === 3 && (node.textContent ?? '').trim() !== '',
        ))
    );
  };
  const hasContent = () => [...document.body.querySelectorAll('*')].some(isContent);
  const pageIsSteady = async ({ deadline }) => {
    let lastSize = -1;
    let steadyPolls = 0;
    while (steadyPolls < 4 && performance.now() < deadline) {
      const size = document.getElementsByTagName('*').length;
      const isBooted = document.getElementById('boot-shell') === null;
      const isClicked = !document.documentElement.hasAttribute('data-scene-clicks');
      const isResting = isBooted && isClicked && size === lastSize;
      steadyPolls = isResting && hasContent() ? steadyPolls + 1 : 0;
      lastSize = size;
      await pausePage(50);
    }
    return steadyPolls >= 4;
  };
  if (!(await pageIsSteady({ deadline: startedAt + bootMs }))) {
    return {
      total: 0,
      tested: 0,
      isOutOfTime: false,
      isSettled: false,
      isBlank: document.getElementById('boot-shell') !== null || !hasContent(),
      skipped: [],
      results: [],
    };
  }

  const isExpandedAtLoad = hasExpandedTrigger();
  const closeDeadline = performance.now() + closeMs;
  while (performance.now() < closeDeadline && hasExpandedTrigger()) {
    pressEscape();
    await pausePage(100);
  }
  if (isExpandedAtLoad) {
    await pausePage(closeMs / 4);
  }
  const persistent = new Set(currentMenus());
  const strayMenus = () => currentMenus().filter((menu) => !persistent.has(menu));

  const drawnTriggers = () =>
    [...document.querySelectorAll('[aria-haspopup="menu"]')].filter(isDrawn);
  const onScreenNow = (trigger) =>
    trigger.isConnected && isDrawn(trigger)
      ? trigger
      : drawnTriggers().find((candidate) => labelOf(candidate) === labelOf(trigger));
  const sampleOf = (triggers) => {
    const kinds = new Map();
    for (const trigger of triggers) {
      const kind = kindOf(trigger);
      kinds.set(kind, [...(kinds.get(kind) ?? []), trigger]);
    }
    return [...kinds.values()]
      .flatMap((group) => {
        const picks = [0, Math.floor(group.length / 2), group.length - 1];
        return [...new Set(picks)].slice(0, perKind).map((index) => group[index]);
      })
      .slice(0, maxTriggers);
  };
  const namesOf = (triggers) => [...new Set(triggers.map(labelOf))].sort().join('|');

  const runStartedAt = performance.now();
  const isShort = (result) => result.rows < minRows;
  const skipped = new Set();
  let isOutOfTime = false;
  const sweep = async (sampled) => {
    const results = [];
    for (const trigger of sampled) {
      if (performance.now() - runStartedAt > budgetMs) {
        isOutOfTime = true;
        break;
      }
      let opened = [];
      let shown = onScreenNow(trigger);
      for (
        let attempt = 0;
        attempt < 2 && opened.length === 0 && shown !== undefined;
        attempt += 1
      ) {
        if (shown.getAttribute('aria-expanded') !== 'true') {
          shown.click();
        }
        const openDeadline = performance.now() + openMs;
        while (performance.now() < openDeadline) {
          opened = strayMenus();
          if (opened.length > 0) break;
          await pausePage(25);
        }
        shown = opened.length > 0 ? shown : onScreenNow(trigger);
      }
      if (shown === undefined) {
        skipped.add(labelOf(trigger));
        continue;
      }
      let rows = rowsIn(opened);
      let stablePolls = 0;
      const settleDeadline = performance.now() + openMs;
      while (opened.length > 0 && stablePolls < 2 && performance.now() < settleDeadline) {
        await pausePage(30);
        opened = strayMenus();
        const next = rowsIn(opened);
        stablePolls = next === rows ? stablePolls + 1 : 0;
        rows = next;
      }
      results.push({
        trigger: labelOf(trigger),
        kind: kindOf(trigger),
        isOpen: opened.length > 0,
        rows,
      });
      const settleCloseDeadline = performance.now() + closeMs;
      pressEscape();
      while (performance.now() < settleCloseDeadline && strayMenus().length > 0) {
        await pausePage(25);
      }
      if (strayMenus().length > 0) {
        document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        await pausePage(closeMs / 2);
      }
    }
    return results;
  };

  let triggers = drawnTriggers();
  let results = await sweep(sampleOf(triggers));
  let isSettled = true;
  const shortEarlier = [];
  for (let round = 1; round < maxRounds && !isOutOfTime; round += 1) {
    const budgetEnd = runStartedAt + budgetMs;
    isSettled = await pageIsSteady({ deadline: Math.min(performance.now() + bootMs, budgetEnd) });
    if (!isSettled) {
      isOutOfTime = performance.now() >= budgetEnd;
      break;
    }
    const shownNow = drawnTriggers();
    if (namesOf(shownNow) === namesOf(triggers)) {
      break;
    }
    triggers = shownNow;
    shortEarlier.push(...results.filter((result) => result.isOpen && isShort(result)));
    results = await sweep(sampleOf(triggers));
  }
  const shortNow = new Set(results.filter(isShort).map(({ trigger }) => trigger));
  return {
    total: triggers.length,
    tested: results.length,
    isOutOfTime,
    isSettled,
    isBlank: false,
    skipped: [...skipped],
    results: [...shortEarlier.filter(({ trigger }) => !shortNow.has(trigger)), ...results],
  };
};

export const probeUntilSettled = async ({ look, tries = MENU_SCENE_TRIES }) => {
  let probe = await look();
  for (let attempt = 1; attempt < tries && !probe.isSettled; attempt += 1) {
    probe = await look();
  }
  return probe;
};

export const menuRowsFailures = ({ scene, probe }) => {
  const failures = [];
  const short = probe.results.filter((result) => result.rows < MENU_MIN_ROWS);
  if (short.length > 0) {
    failures.push({
      scene,
      check: 'a menu trigger opens to fewer than two rows',
      short: short.map(({ trigger, isOpen, rows }) => ({ trigger, isOpen, rows })),
    });
  }
  if (!probe.isSettled) {
    failures.push({
      scene,
      check: probe.isBlank ? 'the scene rendered nothing' : 'the scene did not settle',
    });
  }
  if (probe.isOutOfTime) {
    failures.push({
      scene,
      check: 'menu probe ran out of time',
      tested: probe.tested,
      total: probe.total,
    });
  }
  return failures;
};

export const measureMenuRows = async ({ send, scene, open, run }) => {
  const startedAt = Date.now();
  let looks = 0;
  const probe = await probeUntilSettled({
    look: async () => {
      looks += 1;
      await open({
        send,
        scene,
        width: MENU_SCENE_WIDTH,
        zoom: 1,
        readySelector: '#root > *',
        settleMs: MENU_SCENE_SETTLE_MS,
      });
      return run(send, menuRowsProbe, MENU_PROBE_PARAMS);
    },
  });
  const again = looks > 1 ? `, try ${looks}` : '';
  const gone = probe.skipped.length > 0 ? `, left before a menu: ${probe.skipped.join(', ')}` : '';
  console.log(
    `${scene}: ${probe.tested} of ${probe.total} menu triggers opened in ${Date.now() - startedAt}ms${again}${gone}`,
  );
  return { failures: menuRowsFailures({ scene, probe }), wraps: 0, tested: probe.tested };
};
