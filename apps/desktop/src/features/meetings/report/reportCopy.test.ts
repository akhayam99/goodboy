import { describe, expect, it } from 'vitest';
import { NAMES } from '../../../shared/utils/names';
import { REPORT_COPY } from './reportCopy';

describe('REPORT_COPY', () => {
  it('names the action that begins work with the one start verb', () => {
    expect(REPORT_COPY.startSessionLabel).toBe(NAMES.start);
  });
});
