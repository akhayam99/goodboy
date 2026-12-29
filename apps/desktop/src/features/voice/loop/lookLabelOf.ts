import { plainToolNameOf } from './plainToolNameOf';

type Params = {
  readonly tool: string;
};

const LABELS: Readonly<{ [tool: string]: string }> = {
  'look.screen': 'Where you are',
  'look.sessions': 'Sessions',
  'look.session': 'Session',
  'look.pullRequest': 'Pull request',
  'look.board': 'Board',
  'look.tasks': 'Tasks',
  'look.task': 'Task',
  'look.calendar': 'Calendar',
  'look.settings': 'Settings',
  'look.watches': 'Watches',
  'look.checkLog': 'Check log',
  'look.terminal': 'Terminal',
  'look.transcript': 'Transcript',
  'look.page': 'Browser page',
  'look.diff': 'Diff',
  'look.terminals': 'Terminals',
  'look.projects': 'Projects',
  'look.guide': 'Guide',
  'look.ports': 'Ports',
  'look.workflows': 'Workflows',
  'look.usage': 'Provider usage',
  'look.storage': 'Storage',
  'look.mails': 'Mail',
  'look.mail': 'Mail',
};

export const lookLabelOf = ({ tool }: Params): string => {
  const known = LABELS[tool];
  if (known !== undefined) {
    return known;
  }
  const plain = plainToolNameOf({ tool });
  return `${plain.charAt(0).toUpperCase()}${plain.slice(1)}`;
};
