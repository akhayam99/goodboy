import type { CustomProvider } from '@goodboy/types';
import { withoutDirectionMarks } from './withoutDirectionMarks';

type Params = {
  readonly provider: CustomProvider;
};

export const customModelNames = ({ provider }: Params): ReadonlyMap<string, string> => {
  const models = provider.models.filter((model) => model.isEnabled);
  const ids = new Set(models.map((model) => model.id));
  const labelCounts = new Map<string, number>();
  for (const { label } of models) {
    labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1);
  }
  return new Map(
    models.map(({ id, label }) => {
      const isTaken = labelCounts.get(label) !== 1 || (label !== id && ids.has(label));
      return [id, withoutDirectionMarks({ text: isTaken ? id : label })];
    }),
  );
};
