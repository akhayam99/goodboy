import type { ModelOutcomeRow } from '@goodboy/db/model-outcomes';
import { formatUsd } from '@goodboy/ui';
import { countNoun } from '../../../shared/utils/countNoun';
import { turnShareOf } from '../lib';
import { wilsonInterval } from './wilsonInterval';

const MIN_JOBS = 10;

export type OutcomeFigure = Readonly<{
  value: string;
  detail: string;
  isEnough: boolean;
}>;

export type ModelOutcomeFigures = Readonly<{
  jobs: string;
  heavyShare: string | null;
  firstGreen: OutcomeFigure;
  continued: OutcomeFigure;
  unfinished: string;
  costPerGreen: OutcomeFigure;
}>;

type ShareParams = {
  readonly part: number;
  readonly whole: number;
};

type ScarceParams = {
  readonly jobs: number;
};

const scarceFigureOf = ({ jobs }: ScarceParams): OutcomeFigure => ({
  value: 'Not enough data',
  detail: `${jobs} of ${MIN_JOBS} jobs needed`,
  isEnough: false,
});

const likelyRangeOf = ({ part, whole }: ShareParams): string => {
  const interval = wilsonInterval({ part, whole });
  return interval === null
    ? ''
    : `, likely ${Math.round(interval.low * 100)}% to ${Math.round(interval.high * 100)}%`;
};

const shareFigureOf = ({ part, whole }: ShareParams): OutcomeFigure => {
  const share = turnShareOf({ part, whole });
  if (share === null || whole < MIN_JOBS) {
    return scarceFigureOf({ jobs: whole });
  }
  return { value: share, detail: `${part} of ${whole}`, isEnough: true };
};

type RowParams = {
  readonly row: ModelOutcomeRow;
};

const firstGreenFigureOf = ({ row }: RowParams): OutcomeFigure => {
  const counts = { part: row.firstGreenJobs, whole: row.checkedJobs };
  const figure = shareFigureOf(counts);
  return figure.isEnough
    ? { ...figure, detail: `${figure.detail}${likelyRangeOf(counts)}` }
    : figure;
};

const costFigureOf = ({ row }: RowParams): OutcomeFigure => {
  if (row.pricedJobs < MIN_JOBS) {
    return scarceFigureOf({ jobs: row.pricedJobs });
  }
  return {
    value:
      row.pricedGreenJobs === 0 ? 'None green' : formatUsd(row.pricedCostUsd / row.pricedGreenJobs),
    detail: countNoun({ count: row.pricedJobs, one: 'job' }),
    isEnough: true,
  };
};

const heavyShareOf = ({ row }: RowParams): string | null => {
  const share = turnShareOf({ part: row.heavyJobs, whole: row.knownDifficultyJobs });
  return share === null || row.knownDifficultyJobs < MIN_JOBS ? null : `${share} heavy jobs`;
};

export const modelOutcomeFigures = ({ row }: RowParams): ModelOutcomeFigures => ({
  jobs: String(row.jobs),
  heavyShare: heavyShareOf({ row }),
  firstGreen: firstGreenFigureOf({ row }),
  continued: shareFigureOf({ part: row.continuedJobs, whole: row.completedJobs }),
  unfinished: String(row.unfinishedJobs),
  costPerGreen: costFigureOf({ row }),
});
