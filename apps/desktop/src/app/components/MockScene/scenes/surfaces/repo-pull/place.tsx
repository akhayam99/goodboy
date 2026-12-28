import { RepoPullScene } from './RepoPullScene';

export const REPO_PULL_SCENES = {
  'repo-pull-badge': () => <RepoPullScene variant="badge" />,
  'repo-pull-one': () => <RepoPullScene variant="one" />,
  'repo-pull-three': () => <RepoPullScene variant="three" />,
  'repo-pull-many': () => <RepoPullScene variant="many" />,
  'repo-pull-pulling': () => <RepoPullScene variant="pulling" />,
  'repo-pull-refused': () => <RepoPullScene variant="refused" />,
  'repo-pull-done': () => <RepoPullScene variant="done" />,
  'repo-pull-bar': () => <RepoPullScene variant="bar" />,
};
