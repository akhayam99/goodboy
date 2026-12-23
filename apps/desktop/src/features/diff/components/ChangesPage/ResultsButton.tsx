import { Button, Tooltip } from '@goodboy/ui';

type Props = {
  readonly label: string;
  readonly onNext: () => void;
};

const RESULTS_HINT = 'Go to the next result';

export const ResultsButton = ({ label, onNext }: Props) => (
  <Tooltip content={RESULTS_HINT}>
    <Button size="xs" variant="ghost" data-diff-results="" onClick={onNext}>
      {label}
    </Button>
  </Tooltip>
);
