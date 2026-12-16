import { TERMINAL_TAB_METRICS } from './terminalTabMetrics';

type Params = {
  readonly hasNewTab: boolean;
};

export const terminalHeadMinWidthOf = ({ hasNewTab }: Params): number =>
  TERMINAL_TAB_METRICS.floor +
  TERMINAL_TAB_METRICS.frame +
  (hasNewTab ? TERMINAL_TAB_METRICS.newTab : 0);
