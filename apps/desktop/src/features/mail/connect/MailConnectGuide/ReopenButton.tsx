import { Button } from '@goodboy/ui';

type Props = {
  readonly label: string;
  readonly onOpen: () => void;
};

export const ReopenButton = ({ label, onOpen }: Props) => (
  <Button size="xs" variant="quiet" onClick={onOpen}>
    {label}
  </Button>
);
