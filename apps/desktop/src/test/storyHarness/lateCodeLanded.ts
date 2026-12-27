import { vi } from 'vitest';

export const lateCodeLanded = (): Promise<void> => vi.dynamicImportSettled();
