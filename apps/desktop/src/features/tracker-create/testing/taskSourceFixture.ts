import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import type { WorkspaceId } from '@goodboy/types';
import type { TaskSource } from '../trackerCreateTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly source?: Partial<TaskSource>;
};

export const taskSourceFixture = ({ workspaceId, source = {} }: Params): TaskSource => ({
  kind: 'slack',
  workspaceId,
  isPublic: true,
  permalink: 'https://harborline.slack.com/archives/C0PAYMENTS/p1766999000000100',
  title: 'Refunds on two invoices are one cent off',
  quote: untrustedBlock({
    source: 'a Slack message',
    text: [
      'Nora Vale: Refunds on two invoices are one cent off since Friday.',
      'Luca Prim: The ledger rounds each line, the invoice rounds the total.',
      'Nora Vale: Can someone make both round the total?',
    ].join('\n'),
  }),
  quoteName: 'this thread',
  linkName: 'the thread in #payments-api',
  ...source,
});
