import type { MonitoringModel } from '../../hooks/useMonitoringModel';

type Params = {
  readonly model: MonitoringModel;
};

export const isMonitoringEmpty = ({ model }: Params): boolean =>
  model.status === 'ready' &&
  model.query === '' &&
  model.target === null &&
  model.items.length === 0 &&
  model.pinned.length === 0 &&
  model.leftovers.length === 0 &&
  model.hiddenCount === 0;
