import { expect, test as base } from '@playwright/test';
import { watchProblems } from './watchProblems';

type Fixtures = {
  readonly problems: ReadonlyArray<string>;
};

export const test = base.extend<Fixtures>({
  problems: [
    async ({ page }, use) => {
      const problems = await watchProblems({ page });
      await use(problems);
      expect(problems, 'errors of the page and requests that failed').toEqual([]);
    },
    { auto: true },
  ],
});
