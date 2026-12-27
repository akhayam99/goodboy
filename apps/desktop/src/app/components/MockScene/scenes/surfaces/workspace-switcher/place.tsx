import { SwitcherScene } from './SwitcherScene';

export const WORKSPACE_SWITCHER_SCENES = {
  'workspace-switcher-one': () => <SwitcherScene variant="one" />,
  'workspace-switcher-two': () => <SwitcherScene variant="two" />,
  'workspace-switcher-long': () => <SwitcherScene variant="long" />,
  'workspace-switcher-many': () => <SwitcherScene variant="many" />,
  'workspace-switcher-busy': () => <SwitcherScene variant="busy" />,
  'workspace-switcher-bar': () => <SwitcherScene variant="bar" />,
};
