import { OverviewCalmScene } from './OverviewCalmScene';

export const OVERVIEW_CALM_SCENES = {
  'overview-calm-one': () => <OverviewCalmScene kind="one" />,
  'overview-calm-nothing': () => <OverviewCalmScene kind="nothing" />,
  'overview-calm-five': () => <OverviewCalmScene kind="five" />,
  'overview-calm-running': () => <OverviewCalmScene kind="running" />,
  'overview-calm-offline': () => <OverviewCalmScene kind="offline" />,
  'overview-calm-repositories': () => <OverviewCalmScene kind="repositories" />,
  'overview-calm-long': () => <OverviewCalmScene kind="long" />,
} as const;
