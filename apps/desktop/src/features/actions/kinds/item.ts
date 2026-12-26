import { SquareArrowOutUpRight } from '@goodboy/ui/icons';
import type { ItemActionTarget, ObjectKindDefinition } from '../types';

export type ItemFacts = {
  readonly name: string;
  readonly openLabel: string;
  readonly onOpen: (() => void) | null;
};

export const ITEM_KIND: ObjectKindDefinition<ItemActionTarget, ItemFacts> = {
  noun: 'item',
  facts: ({ target }) => target.facts,
  actions: [
    {
      id: 'item.open',
      label: ({ facts }) => facts.openLabel,
      icon: SquareArrowOutUpRight,
      group: 'open',
      placement: 'palette',
      when: ({ facts }) => facts.onOpen !== null,
      run: ({ facts }) => facts.onOpen?.(),
    },
  ],
};
