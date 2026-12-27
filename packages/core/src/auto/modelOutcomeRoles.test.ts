import { describe, expect, it } from 'vitest';
import { MODEL_OUTCOME_ROLES } from '@goodboy/db/model-outcomes';
import { AUTO_JOBS, JOBS } from './jobs';

describe('the roles of Results by model', () => {
  it('are the jobs that change files', () => {
    const writers = AUTO_JOBS.filter((job) => JOBS[job].set === 'write');

    expect([...MODEL_OUTCOME_ROLES].sort()).toEqual([...writers].sort());
  });
});
