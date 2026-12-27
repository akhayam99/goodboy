import { tintClasses, cn } from '@goodboy/ui';

type Props = {
  readonly count: number;
  readonly noun: string;
  readonly end?: 'last' | 'oldest';
};

export const ContextCutLine = ({ count, noun, end = 'last' }: Props) => (
  <p data-context-cut="" className={cn('text-meta', tintClasses('warning').text)}>
    {count === 1
      ? `The ${end} ${noun} doesn't reach the agents, this part is full`
      : `The ${end} ${count} ${noun}s don't reach the agents, this part is full`}
  </p>
);
