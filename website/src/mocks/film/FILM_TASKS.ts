import type { FilmTaskGroup } from './FilmTaskGroup';

export const FILM_TASKS: readonly FilmTaskGroup[] = [
  {
    name: 'In progress',
    count: 3,
    tasks: [
      {
        ref: 'HBL-412',
        title: 'Show refund status on orders',
        source: 'linear',
        age: '4m ago',
        isPicked: true,
      },
      {
        ref: 'HBL-405',
        title: 'Ledger export times out over 10k rows',
        source: 'linear',
        age: '32m ago',
        isPicked: false,
      },
      {
        ref: 'NW-88',
        title: 'Retry webhook delivery after a 502',
        source: 'jira',
        age: '1h ago',
        isPicked: false,
      },
    ],
  },
  {
    name: 'Unresolved',
    count: 2,
    tasks: [
      {
        ref: '7001',
        title: 'TypeError in refund job',
        source: 'sentry',
        age: '6m ago',
        isPicked: false,
      },
      {
        ref: '7002',
        title: 'TypeError in payout batch',
        source: 'sentry',
        age: '19m ago',
        isPicked: false,
      },
    ],
  },
  {
    name: 'Open',
    count: 2,
    tasks: [
      {
        ref: '#214',
        title: 'Pin the base image in the build',
        source: 'github',
        age: '2h ago',
        isPicked: false,
      },
      {
        ref: '',
        title: 'Can someone look at receipts showing the wrong total?',
        source: 'slack',
        age: '3h ago',
        isPicked: false,
      },
    ],
  },
];
