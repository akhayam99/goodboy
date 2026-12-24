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
  'look.calendar': 'Calendar',
  'look.settings': 'Settings',
  'look.watches': 'Watches',
  'look.terminals': 'Terminals',
  'look.projects': 'Projects',
};

export const lookLabelOf = ({ tool }: Params): string => LABELS[tool] ?? tool;
