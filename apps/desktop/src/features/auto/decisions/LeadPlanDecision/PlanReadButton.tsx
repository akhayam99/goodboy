import { Button } from '@goodboy/ui';

type Props = {
  readonly title: string;
  readonly onOpen: () => void;
};

export const PlanReadButton = ({ title, onOpen }: Props) => (
  <Button variant="quiet" size="xs" aria-label={`Read the plan ${title}`} onClick={onOpen}>
    Read
  </Button>
);
