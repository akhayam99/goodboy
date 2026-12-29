import type { GitlabIssue } from '../../../integrations/gitlab/client';

type Params = Partial<GitlabIssue> & Pick<GitlabIssue, 'id' | 'title'>;

export const aGitlabIssue = ({ id, title, ...rest }: Params): GitlabIssue => ({
  id,
  iid: id,
  projectId: 1,
  title,
  description: null,
  state: 'opened',
  webUrl: `https://gitlab.example.com/northwind/notify-relay/-/issues/${id}`,
  references: { full: `northwind/notify-relay#${id}` },
  updatedAt: '2026-12-15T09:00:00.000Z',
  milestone: null,
  labels: [],
  ...rest,
});
