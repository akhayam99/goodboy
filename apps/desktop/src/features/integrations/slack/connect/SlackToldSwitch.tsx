import { SlackSwitchRow } from './SlackSwitchRow';

type Props = {
  readonly isOn: boolean;
  readonly onChange: (isOn: boolean) => void;
};

export const SlackToldSwitch = ({ isOn, onChange }: Props) => (
  <SlackSwitchRow
    title="Tell me when someone names me"
    help="Also in public channels you joined and don't follow"
    isOn={isOn}
    onChange={onChange}
  />
);
