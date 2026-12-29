import { SlackConnectScene } from './SlackConnectScene';

export const CONNECT_SLACK_SCENES = {
  'connect-slack-open': () => <SlackConnectScene variant="open" />,
  'connect-slack-paste': () => <SlackConnectScene variant="paste" />,
  'connect-slack-app': () => <SlackConnectScene variant="app" />,
  'connect-slack-refused': () => <SlackConnectScene variant="refused" />,
  'connect-slack-admin': () => <SlackConnectScene variant="admin" />,
  'connect-slack-channels': () => <SlackConnectScene variant="channels" />,
  'connect-slack-many': () => <SlackConnectScene variant="many" />,
  'connect-slack-long': () => <SlackConnectScene variant="long" />,
  'connect-slack-none': () => <SlackConnectScene variant="none" />,
  'connect-slack-failed': () => <SlackConnectScene variant="failed" />,
  'connect-slack-slow': () => <SlackConnectScene variant="slow" />,
};
