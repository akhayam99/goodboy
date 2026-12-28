import { describe, expect, it } from 'vitest';
import { AUTO_JOBS, JOBS } from '@goodboy/core/auto';
import { isConfinedWriterRole } from './isConfinedWriterRole';

describe('isConfinedWriterRole', () => {
  it('knows every job that core lets write files, and no other', () => {
    const writers = AUTO_JOBS.filter((role) => isConfinedWriterRole({ role }));

    expect(writers).toEqual(AUTO_JOBS.filter((job) => JOBS[job].set === 'write'));
  });
});
