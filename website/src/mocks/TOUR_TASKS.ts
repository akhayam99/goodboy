import type { TourTask } from './TourTask';

export const TOUR_TASKS: readonly TourTask[] = [
  {
    id: 'github',
    source: 'github',
    tool: 'GitHub',
    ref: '#187',
    title: 'Pin the base image in the build',
    isPicked: false,
  },
  {
    id: 'linear',
    source: 'linear',
    tool: 'Linear',
    ref: 'CAS-231',
    title: 'Refunds on split payments keep the second charge',
    isPicked: true,
  },
  {
    id: 'jira',
    source: 'jira',
    tool: 'Jira',
    ref: 'LED-88',
    title: 'Retry the ledger export on timeout',
    isPicked: false,
  },
  {
    id: 'sentry',
    source: 'sentry',
    tool: 'Sentry',
    ref: 'NR-14',
    title: 'TypeError in the notify-relay webhook',
    isPicked: false,
  },
  {
    id: 'slack',
    source: 'slack',
    tool: 'Slack',
    ref: '#payments',
    title: 'Receipt emails show the wrong total',
    isPicked: false,
  },
];
