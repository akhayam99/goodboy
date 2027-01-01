export const PAGES_FOR_PEOPLE = [
  { path: 'docs/features/', kind: 'guide', reason: 'the reader of the app opens it' },
  { path: 'docs/walkthroughs/', kind: 'guide', reason: 'the reader of the app follows it' },
  { path: 'docs/first-session.md', kind: 'guide', reason: 'a new user follows it' },
  { path: 'README.md', kind: 'outside', reason: 'the front page of the repository' },
  { path: 'FEATURES.md', kind: 'outside', reason: 'the public list of features' },
  { path: 'CHANGELOG.md', kind: 'outside', reason: 'the record of every release' },
  { path: 'SECURITY.md', kind: 'outside', reason: 'the public security policy' },
  { path: 'LICENSE.md', kind: 'outside', reason: 'a legal text' },
  { path: 'THIRD_PARTY_NOTICES.md', kind: 'outside', reason: 'a legal text' },
  { path: '.github/', kind: 'outside', reason: 'the host shows it as a form' },
];

export const isAgentPage = ({ path }) =>
  !PAGES_FOR_PEOPLE.some((row) =>
    row.path.endsWith('/') ? path.startsWith(row.path) : path === row.path,
  );
