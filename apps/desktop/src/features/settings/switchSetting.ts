type ValueParams<Value> = {
  readonly value: Value;
};

export type SwitchValue = ValueParams<boolean>;

export const SWITCH_SETTING = {
  encode: ({ value: isOn }: SwitchValue): string => (isOn ? 'true' : 'false'),
  display: ({ value: isOn }: SwitchValue): string => (isOn ? 'On' : 'Off'),
};
