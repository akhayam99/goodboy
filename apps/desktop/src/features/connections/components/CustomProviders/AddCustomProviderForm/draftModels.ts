import { uniqueTextsOf, withoutDirectionMarks } from '@goodboy/core/providers';
import type { CustomProviderModel } from '@goodboy/types';

export type DraftModel = {
  readonly id: string;
  readonly name: string;
  readonly label: string;
  readonly isEnabled: boolean;
  readonly input: string;
  readonly output: string;
};

type FromIdsParams = {
  readonly ids: ReadonlyArray<string>;
};

export const draftsFromIds = ({ ids }: FromIdsParams): ReadonlyArray<DraftModel> => {
  const names = uniqueTextsOf({ texts: ids.map((id) => withoutDirectionMarks({ text: id })) });
  return ids.map((id, index) => {
    const name = names[index] ?? '';
    return { id, name, label: name, isEnabled: false, input: '', output: '' };
  });
};

type PriceParams = {
  readonly text: string;
};

const priceOf = ({ text }: PriceParams): number | null | 'invalid' => {
  const trimmed = text.trim();
  if (trimmed === '') {
    return null;
  }
  const value = Number(trimmed);
  return Number.isFinite(value) && value >= 0 ? value : 'invalid';
};

type ModelsParams = {
  readonly drafts: ReadonlyArray<DraftModel>;
};

export type ModelsResult =
  | { readonly kind: 'ok'; readonly models: ReadonlyArray<CustomProviderModel> }
  | { readonly kind: 'invalid'; readonly reason: string };

export const modelsOfDrafts = ({ drafts }: ModelsParams): ModelsResult => {
  const models: Array<CustomProviderModel> = [];
  for (const draft of drafts) {
    const input = priceOf({ text: draft.input });
    const output = priceOf({ text: draft.output });
    if (input === 'invalid' || output === 'invalid') {
      return { kind: 'invalid', reason: `The price of ${draft.name} isn't a number.` };
    }
    if ((input === null) !== (output === null)) {
      return { kind: 'invalid', reason: `Give ${draft.name} both prices, or none.` };
    }
    const label = draft.label.trim() === '' ? draft.name : draft.label.trim();
    models.push({
      id: draft.id,
      label,
      isEnabled: draft.isEnabled,
      inputPerMtok: input,
      outputPerMtok: output,
    });
  }
  return { kind: 'ok', models };
};
