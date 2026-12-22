import { BusyControlsScene } from './BusyControlsScene';

export const BUSY_CONTROLS_SCENES = {
  'busy-controls': () => <BusyControlsScene theme="dark" material="solid" />,
  'busy-controls-light': () => <BusyControlsScene theme="light" material="solid" />,
  'busy-controls-glass': () => <BusyControlsScene theme="dark" material="glass" />,
};
