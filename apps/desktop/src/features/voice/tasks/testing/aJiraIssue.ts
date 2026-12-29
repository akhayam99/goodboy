import type { JiraIssue } from '../../../integrations/jira/client';

type Params = Partial<JiraIssue> & Pick<JiraIssue, 'id' | 'summary'>;

export const aJiraIssue = ({ id, summary, ...rest }: Params): JiraIssue => ({
  id,
  key: `ACME-${id}`,
  summary,
  description: '',
  status: 'To do',
  statusCategory: 'new',
  issueType: 'Task',
  priority: null,
  assignee: null,
  reporter: null,
  labels: [],
  created: '2026-12-01T09:00:00.000Z',
  updated: '2026-12-15T09:00:00.000Z',
  url: `https://example.com/acme/browse/ACME-${id}`,
  ...rest,
});
