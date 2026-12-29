const PEOPLE = [
  { id: 'nora-vale', name: 'Nora Vale' },
  { id: 'luca-prim', name: 'Luca Prim' },
];

const REPOSITORIES = {
  places: [
    { id: 'harborline/payments-api', name: 'harborline/payments-api', isPublic: false },
    { id: 'harborline/ledger-core', name: 'harborline/ledger-core', isPublic: false },
  ],
  isCut: false,
};

const DRAFT = {
  title: 'Round refunds on the invoice total',
  text: 'Refunds on two invoices are one cent off since Friday. The ledger rounds each line and the invoice rounds the total.\n\nMake the ledger round the total too, then check the two invoices again.',
};

export const taskAnswers = {
  issues_made_from: () => [],
  summarize_session: () => ({
    stdout: JSON.stringify({ type: 'result', subtype: 'success', result: JSON.stringify(DRAFT) }),
    stderr: '',
    exitCode: 0,
  }),
  worktree_remote_url: () => null,
  linear_issue_places: () => ({
    places: [
      { id: 'team-ledger', name: 'Ledger', isPublic: null },
      { id: 'team-payments', name: 'Payments', isPublic: null },
    ],
    isCut: false,
  }),
  jira_issue_places: () => ({
    places: [
      { id: 'LED', name: 'ledger-core', isPublic: null },
      { id: 'PAY', name: 'payments-api', isPublic: null },
    ],
    isCut: false,
  }),
  gitlab_issue_places: () => REPOSITORIES,
  github_issue_places: () => REPOSITORIES,
  linear_issue_people: () => PEOPLE,
  jira_issue_people: () => PEOPLE,
  gitlab_issue_people: () => PEOPLE,
  github_issue_people: () => PEOPLE,
  jira_issue_kind: () => ({
    typeId: '10001',
    typeName: 'Task',
    needs: [],
    isPersonNeeded: false,
  }),
  linear_create_issue: () => ({
    key: 'LED-12',
    url: 'https://linear.app/harborline/issue/LED-12',
  }),
  jira_create_issue: () => ({ key: 'LED-13', url: 'https://harborline.example/browse/LED-13' }),
  gitlab_create_issue: () => ({
    key: 'ledger-core#14',
    url: 'https://gitlab.harborline.example/harborline/ledger-core/-/issues/14',
  }),
  github_create_issue: () => ({
    key: 'ledger-core#15',
    url: 'https://github.com/harborline/ledger-core/issues/15',
  }),
} as const satisfies Readonly<Record<string, () => unknown>>;
