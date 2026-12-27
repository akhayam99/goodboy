import { Button, Notice } from '@goodboy/ui';

type Props = {
  readonly label: string;
  readonly isRefused: boolean;
  readonly onRenew: () => void;
};

export const KeyProblemNotice = ({ label, isRefused, onRenew }: Props) => (
  <Notice
    tone="danger"
    placement="inline"
    role="alert"
    title={isRefused ? `${label} no longer accepts this key.` : `The ${label} key is missing.`}
    body="Requests fail until you renew it."
    actions={
      <Button size="sm" onClick={onRenew}>
        Renew
      </Button>
    }
  />
);
