import type { SentryIssue } from '../../../integrations/sentry/client';

type Params = Partial<SentryIssue> & Pick<SentryIssue, 'id' | 'title'>;

export const aSentryIssue = ({ id, title, ...rest }: Params): SentryIssue => ({
  id,
  shortId: `PAYMENTS-API-${id}`,
  title,
  culprit: null,
  level: 'error',
  status: 'unresolved',
  count: '12',
  userCount: 3,
  firstSeen: '2026-12-01T09:00:00.000Z',
  lastSeen: '2026-12-15T09:00:00.000Z',
  permalink: `https://example.com/northwind/errors/${id}`,
  metadata: null,
  project: { slug: 'payments-api', name: 'payments-api' },
  ...rest,
});
