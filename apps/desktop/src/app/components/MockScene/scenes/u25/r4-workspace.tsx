import { R4ColumnScene } from './R4ColumnScene';
import { R4ReposMixScene } from './R4ReposMixScene';
import { SwitcherScene } from '../surfaces/workspace-switcher/SwitcherScene';

export const U25_R4_WORKSPACE_SCENES = {
  'r4-column-dark': () => <R4ColumnScene theme="dark" />,
  'r4-column-light': () => <R4ColumnScene theme="light" />,
  'r4-workspace-switcher': () => <SwitcherScene variant="few" />,
  'r4-repos-mix': R4ReposMixScene,
};
