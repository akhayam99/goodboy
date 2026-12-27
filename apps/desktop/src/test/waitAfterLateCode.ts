import { vi } from 'vitest';
import type { getConfig } from '@testing-library/react';

type AsyncWrapper = ReturnType<typeof getConfig>['asyncWrapper'];

type Params = {
  readonly asyncWrapper: AsyncWrapper;
};

const afterLateCode = ({ asyncWrapper }: Params): AsyncWrapper => {
  return (wait) =>
    asyncWrapper(async () => {
      await vi.dynamicImportSettled();
      return wait();
    });
};

if (typeof document !== 'undefined') {
  const library = await import('@testing-library/react');
  const { asyncWrapper } = library.getConfig();
  library.configure({ asyncWrapper: afterLateCode({ asyncWrapper }) });
}
