import type { Tone } from '@goodboy/ui';

export type StepCounts = Readonly<{
  total: number;
  done: number;
  needsYou: number;
  failed: number;
  stopped: number;
}>;

export type StepCountPart = Readonly<{
  key: keyof StepCounts;
  text: string;
  tone: Tone;
}>;

type Params = {
  readonly counts: StepCounts;
};

export const stepCountParts = ({ counts }: Params): ReadonlyArray<StepCountPart> => {
  const { total, done, needsYou, failed, stopped } = counts;
  const parts: ReadonlyArray<StepCountPart> = [
    { key: 'done', text: `${done} of ${total} done`, tone: 'neutral' },
    {
      key: 'needsYou',
      text: `${needsYou} ${needsYou === 1 ? 'needs' : 'need'} you`,
      tone: 'warning',
    },
    { key: 'failed', text: `${failed} failed`, tone: 'danger' },
    { key: 'stopped', text: `${stopped} stopped`, tone: 'neutral' },
  ];
  return parts.filter(({ key }) => key === 'done' || counts[key] > 0);
};
