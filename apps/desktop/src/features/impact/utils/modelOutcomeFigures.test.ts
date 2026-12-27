import { describe, expect, it } from 'vitest';
import type { ModelOutcomeRow } from '@goodboy/db/model-outcomes';
import { modelOutcomeFigures } from './modelOutcomeFigures';

const rowWith = (patch: Partial<ModelOutcomeRow>): ModelOutcomeRow => ({
  role: 'implementer',
  provider: 'anthropic',
  model: 'claude-sonnet-5-5',
  jobs: 20,
  knownDifficultyJobs: 0,
  heavyJobs: 0,
  checkedJobs: 0,
  firstGreenJobs: 0,
  completedJobs: 0,
  continuedJobs: 0,
  unfinishedJobs: 0,
  pricedJobs: 0,
  pricedGreenJobs: 0,
  pricedCostUsd: 0,
  ...patch,
});

describe('the figures of one model', () => {
  it('needs ten jobs for a share', () => {
    const nine = modelOutcomeFigures({ row: rowWith({ checkedJobs: 9, firstGreenJobs: 9 }) });
    const ten = modelOutcomeFigures({ row: rowWith({ checkedJobs: 10, firstGreenJobs: 8 }) });

    expect(nine.firstGreen).toEqual({
      value: 'Not enough data',
      detail: '9 of 10 jobs needed',
      isEnough: false,
    });
    expect(ten.firstGreen).toEqual({
      value: '80%',
      detail: '8 of 10, likely 49% to 94%',
      isEnough: true,
    });
  });

  it('divides what every priced job cost, the red ones too, by the green ones', () => {
    const figures = modelOutcomeFigures({
      row: rowWith({ pricedJobs: 12, pricedGreenJobs: 8, pricedCostUsd: 10 }),
    });

    expect(figures.costPerGreen).toMatchObject({ value: '$1.25', detail: '12 jobs' });
  });

  it('says none green instead of dividing by zero', () => {
    const figures = modelOutcomeFigures({ row: rowWith({ pricedJobs: 10, pricedCostUsd: 4 }) });

    expect(figures.costPerGreen).toMatchObject({ value: 'None green', detail: '10 jobs' });
  });

  it('takes the continued share of the completed jobs, not of all the jobs', () => {
    const figures = modelOutcomeFigures({
      row: rowWith({ jobs: 20, completedJobs: 10, continuedJobs: 5 }),
    });

    expect(figures.continued).toMatchObject({ value: '50%', detail: '5 of 10' });
  });

  it('shows the heavy share only when ten jobs say their difficulty', () => {
    const few = rowWith({ knownDifficultyJobs: 9, heavyJobs: 4 });
    const enough = rowWith({ knownDifficultyJobs: 10, heavyJobs: 4 });

    expect(modelOutcomeFigures({ row: few }).heavyShare).toBeNull();
    expect(modelOutcomeFigures({ row: enough }).heavyShare).toBe('40% heavy jobs');
  });
});
