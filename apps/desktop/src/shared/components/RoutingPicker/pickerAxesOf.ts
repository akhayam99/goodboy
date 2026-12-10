import { modelAxes, visibleCatalog, type HiddenModels } from '@goodboy/core/providers';
import type { CatalogModel, ModelSelection, ProviderId } from '@goodboy/types';

type Params = {
  readonly routing: { readonly provider: ProviderId; readonly selection: ModelSelection };
  readonly model: CatalogModel;
  readonly hidden: HiddenModels;
};

export const pickerAxesOf = ({ routing, model, hidden }: Params) =>
  modelAxes({
    model,
    selection: routing.selection,
    catalog: visibleCatalog({ provider: routing.provider, hidden, currentKey: model.key }),
  });
