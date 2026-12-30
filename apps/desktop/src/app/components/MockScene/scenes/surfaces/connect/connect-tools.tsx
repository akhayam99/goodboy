import { ChatNeedScene } from './ChatNeedScene';
import { ToolFrameScene } from './ToolFrameScene';
import { NO_REACTIONS_ANSWERS } from './NO_REACTIONS_ANSWERS';

export const CONNECT_TOOLS_SCENES = {
  'connect-linear-open': () => <ToolFrameScene tool="linear" />,
  'connect-linear-done': () => <ToolFrameScene tool="linear" hasPaste />,
  'connect-bitbucket-open': () => <ToolFrameScene tool="bitbucket" />,
  'connect-jira-choose': () => <ToolFrameScene tool="jira" hasPaste />,
  'connect-sentry-open': () => <ToolFrameScene tool="sentry" />,
  'connect-chat-need': () => <ChatNeedScene />,
  'connect-slack-weak': () => <ToolFrameScene tool="slack" need="write" hasPaste />,
  'connect-slack-no-reactions': () => (
    <ToolFrameScene tool="slack" need="write" act="react" hasPaste answers={NO_REACTIONS_ANSWERS} />
  ),
};
