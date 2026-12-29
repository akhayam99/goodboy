import { CONNECT_SOURCES } from '../../../connect/connectSources';
import { SLACK_CHOICES, type SlackChoice } from './slackChoices';

type Params = {
  readonly chosen: ReadonlySet<SlackChoice>;
};

export const slackScopesOf = ({ chosen }: Params): ReadonlyArray<string> => [
  ...CONNECT_SOURCES.slack.write.rights.map(({ id }) => id),
  ...SLACK_CHOICES.filter(({ id }) => chosen.has(id)).flatMap(({ scopes }) => scopes),
];
