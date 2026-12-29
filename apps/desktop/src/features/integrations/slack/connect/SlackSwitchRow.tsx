import { Switch } from '@goodboy/ui';

type Props = {
  readonly title: string;
  readonly help: string;
  readonly isOn: boolean;
  readonly onChange: (isOn: boolean) => void;
};

export const SlackSwitchRow = ({ title, help, isOn, onChange }: Props) => (
  <div className="flex min-w-0 items-center justify-between gap-default">
    <span className="flex min-w-0 flex-col">
      <span className="text-ui text-foreground">{title}</span>
      <span className="text-meta text-muted-foreground">{help}</span>
    </span>
    <Switch ariaLabel={title} checked={isOn} onChange={onChange} />
  </div>
);
