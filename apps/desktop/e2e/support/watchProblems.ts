import type { Page } from '@playwright/test';

type Params = {
  readonly page: Page;
};

type OriginParams = {
  readonly url: string;
};

const VISIT_COUNTER = '**/_vercel/insights/script.js';
const LEFT_THE_PAGE: ReadonlySet<string> = new Set([
  'net::ERR_ABORTED',
  'cancelled',
  'Load request cancelled',
]);
const HARMLESS_ERROR = /^ResizeObserver loop /;
const LOCAL_SCHEMES: ReadonlySet<string> = new Set(['data:', 'blob:', 'about:']);

export const watchProblems = async ({ page }: Params): Promise<ReadonlyArray<string>> => {
  const problems: Array<string> = [];
  let home: string | undefined;

  const isAway = ({ url }: OriginParams): boolean => {
    const { origin, protocol } = new URL(url);
    return home !== undefined && origin !== home && !LOCAL_SCHEMES.has(protocol);
  };

  await page.route(VISIT_COUNTER, (route) =>
    route.fulfill({ status: 200, contentType: 'text/javascript', body: '' }),
  );
  page.on('request', (request) => {
    home ??= new URL(request.url()).origin;
    if (isAway({ url: request.url() })) {
      problems.push(`request to another site: ${request.url()}`);
    }
  });
  page.on('console', (message) => {
    if (message.type() === 'error') {
      problems.push(`console error: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => {
    if (!HARMLESS_ERROR.test(error.message)) {
      problems.push(`uncaught error: ${error.message}`);
    }
  });
  page.on('response', (response) => {
    if (response.status() >= 400) {
      problems.push(`${response.status()} from ${response.url()}`);
    }
  });
  page.on('requestfailed', (request) => {
    const reason = request.failure()?.errorText ?? 'unknown reason';
    if (!LEFT_THE_PAGE.has(reason)) {
      problems.push(`request failed, ${reason}: ${request.url()}`);
    }
  });
  return problems;
};
