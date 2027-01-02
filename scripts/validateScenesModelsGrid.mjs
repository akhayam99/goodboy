export const MODELS_GRID_SCENES = ['settings-providers-scope'];
export const MODELS_GRID_WIDTHS = [960, 1280];
export const MODELS_GRID_READY = '[data-weight-row]';
export const MODELS_GRID_TOLERANCE_PX = 0.5;

export const modelsGridProbe = () => {
  const edgesOf = (element) => {
    const box = element.getBoundingClientRect();
    const column = element.closest('[data-page-column]')?.getBoundingClientRect();
    const right = [element, ...element.querySelectorAll('*')].reduce(
      (widest, part) => Math.max(widest, part.getBoundingClientRect().right),
      0,
    );
    return {
      label: (element.textContent ?? '').trim().slice(0, 40),
      left: box.left,
      right: box.right,
      reach: right,
      edge: column?.right ?? window.innerWidth,
    };
  };
  const all = (selector) => [...document.querySelectorAll(selector)].map(edgesOf);
  const page = document.scrollingElement ?? document.documentElement;
  return {
    providers: all('[data-policy-row]'),
    weights: all('[data-weight-column]'),
    models: all('[data-weight-row]'),
    pageOverflow: page.scrollWidth - page.clientWidth,
  };
};

const round = (value) => Math.round(value * 10) / 10;

const spreadOf = (values) => Math.max(...values) - Math.min(...values);

export const modelsGridFailures = ({
  scene,
  width,
  providers,
  weights,
  models,
  pageOverflow,
  tolerance = MODELS_GRID_TOLERANCE_PX,
}) => {
  const missing = Object.entries({ providers, weights, models })
    .filter(([, rows]) => rows.length === 0)
    .map(([name]) => name);
  if (missing.length > 0) {
    return [{ scene, width, check: `measured no ${missing.join(', no ')}` }];
  }
  const failures = [];
  const isRagged =
    spreadOf(providers.map(({ left }) => left)) > tolerance ||
    spreadOf(providers.map(({ right }) => right)) > tolerance;
  if (isRagged) {
    failures.push({
      scene,
      width,
      check: 'the provider rows share both edges',
      rows: providers.map(
        ({ label, left, right }) => `${label}: ${round(left)} to ${round(right)}`,
      ),
    });
  }
  const widths = weights.map(({ left, right }) => right - left);
  if (spreadOf(widths) > tolerance) {
    failures.push({
      scene,
      width,
      check: 'the weight columns share one width',
      widths: widths.map(round),
    });
  }
  const over = [...providers, ...models].filter(({ reach, edge }) => reach > edge + tolerance);
  if (over.length > 0) {
    failures.push({
      scene,
      width,
      check: 'a model row runs past its column',
      rows: over.map(({ label, reach, edge }) => `${label}: ${round(reach)} past ${round(edge)}`),
    });
  }
  if (pageOverflow > tolerance) {
    failures.push({
      scene,
      width,
      check: 'the page scrolls sideways',
      overflow: round(pageOverflow),
    });
  }
  return failures;
};

export const runModelsGrid = async ({ send, only, measure, open, run }) => {
  for (const scene of only === undefined || only === 'models-grid' ? MODELS_GRID_SCENES : []) {
    await measure({
      scene,
      task: async () => {
        const failures = [];
        for (const width of MODELS_GRID_WIDTHS) {
          await open({ send, scene, width, zoom: 1, readySelector: MODELS_GRID_READY });
          const probe = await run(send, modelsGridProbe, null);
          failures.push(...modelsGridFailures({ scene, width, ...probe }));
        }
        console.log(
          `${scene}: ${MODELS_GRID_WIDTHS.length} widths, ${failures.length} grid misses`,
        );
        return { failures, wraps: 0 };
      },
    });
  }
};
