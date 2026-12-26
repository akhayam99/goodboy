import { GithubFrameScene } from './GithubFrameScene';

const OPEN_CLICKS = ['Copy and open GitHub'];

export const CONNECT_GITHUB_SCENES = {
  'connect-github-install': () => <GithubFrameScene isInstalled={false} />,
  'connect-github-code': () => <GithubFrameScene />,
  'connect-github-waiting': () => <GithubFrameScene labels={OPEN_CLICKS} />,
  'connect-github-right': () => <GithubFrameScene isSignedIn right="workflow" />,
  'connect-github-unseen': () => <GithubFrameScene isSignedIn isSeen={false} />,
  'connect-github-done': () => <GithubFrameScene isSignedIn />,
};
