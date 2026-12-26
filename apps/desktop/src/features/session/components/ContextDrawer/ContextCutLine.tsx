import { tintClasses, cn } from '@goodboy/ui';

type Props = {
  readonly count: number;
  readonly noun: string;
};

export const ContextCutLine = ({ count, noun }: Props) => (
  <p data-context-cut="" className={cn('text-meta', tintClasses('warning').text)}>
    {count === 1
      ? `The last ${noun} doesn't reach the agents, this part is full`
      : `The last ${count} ${noun}s don't reach the agents, this part is full`}
  </p>
);
