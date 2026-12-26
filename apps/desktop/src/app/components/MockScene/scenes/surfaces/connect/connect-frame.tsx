import { ConnectFrameScene } from './ConnectFrameScene';
import { CONNECT_SCENE_ANSWERS, CONNECT_SCENE_TOKENS } from './connectSceneAnswers';

const { gitlab, github } = CONNECT_SCENE_TOKENS;
const PASTE_CLICKS = ['Open GitLab'];

const proof = () => CONNECT_SCENE_ANSWERS.proof;
const other = () => CONNECT_SCENE_ANSWERS.other;
const refused = () =>
  Promise.reject({ kind: 'http', message: 'refused', failureKind: 'bad_credentials' });
const offline = () => Promise.reject({ kind: 'http', message: 'offline', failureKind: 'network' });

export const CONNECT_FRAME_SCENES = {
  'connect-gitlab-open': () => <ConnectFrameScene answer={proof} text={null} />,
  'connect-gitlab-paste': () => (
    <ConnectFrameScene answer={proof} text={null} labels={PASTE_CLICKS} />
  ),
  'connect-gitlab-wrong': () => <ConnectFrameScene answer={proof} text={github} />,
  'connect-gitlab-refused': () => <ConnectFrameScene answer={refused} text={gitlab} />,
  'connect-gitlab-offline': () => <ConnectFrameScene answer={offline} text={gitlab} />,
  'connect-gitlab-weak': () => <ConnectFrameScene answer={proof} text={gitlab} need="write" />,
  'connect-gitlab-ended': () => <ConnectFrameScene answer={proof} text={null} held="refused" />,
  'connect-gitlab-other': () => <ConnectFrameScene answer={other} text={gitlab} held="refused" />,
  'connect-gitlab-done': () => <ConnectFrameScene answer={proof} text={gitlab} />,
};
