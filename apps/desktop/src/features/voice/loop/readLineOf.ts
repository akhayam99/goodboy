import { plainToolNameOf } from './plainToolNameOf';

type Params = {
  readonly tools: ReadonlyArray<string>;
};

const READ_NOUNS: Readonly<{ [tool: string]: string }> = {
  'look.screen': 'the screen',
  'look.sessions': 'the sessions',
  'look.session': 'the session',
  'look.pullRequest': 'the pull request',
  'look.board': 'the board',
  'look.tasks': 'the tasks',
  'look.task': 'the task',
  'look.calendar': 'the calendar',
  'look.settings': 'the settings',
  'look.watches': 'the watches',
  'look.checkLog': 'the check log',
  'look.terminal': 'the terminal',
  'look.transcript': 'the transcript',
  'look.page': 'the page in the browser',
  'look.diff': 'the diff',
  'look.guide': 'the guide',
  'look.ports': 'the ports',
  'look.workflows': 'the workflows',
  'look.usage': 'the provider usage',
  'look.storage': 'the storage',
  'look.mails': 'the mail',
  'look.mail': 'the mail',
  'look.threads': 'the Slack threads',
  'look.thread': 'the Slack thread',
};

export const readLineOf = ({ tools }: Params): string => {
  const nouns = [
    ...new Set(tools.map((tool) => READ_NOUNS[tool] ?? `the ${plainToolNameOf({ tool })}`)),
  ];
  const last = nouns[nouns.length - 1] ?? 'the app';
  return nouns.length <= 1 ? `Read ${last}` : `Read ${nouns.slice(0, -1).join(', ')} and ${last}`;
};
