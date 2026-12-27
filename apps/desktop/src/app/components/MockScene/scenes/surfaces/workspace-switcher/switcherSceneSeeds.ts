export type SwitcherVariant = 'few' | 'one' | 'two' | 'long' | 'many' | 'busy' | 'bar';

export type OtherSeed = {
  readonly id: string;
  readonly name: string;
  readonly agoMs: number;
  readonly reasonWords?: ReadonlyArray<string>;
  readonly isInOtherWindow?: boolean;
  readonly isUnread?: boolean;
  readonly isDisconnected?: boolean;
};

const HOUR = 3_600_000;
const DAY = 86_400_000;

const NORTHWIND: OtherSeed = {
  id: 'northwind',
  name: 'Northwind',
  agoMs: 2 * HOUR,
  reasonWords: ['Question for you'],
};
const ACME: OtherSeed = { id: 'acme', name: 'Acme', agoMs: 3 * DAY };
const CASCADIA: OtherSeed = {
  id: 'cascadia',
  name: 'Cascadia',
  agoMs: 9 * DAY,
  isDisconnected: true,
};

const MANY: ReadonlyArray<OtherSeed> = Array.from({ length: 10 }, (_, index) => ({
  id: `acme-${index + 1}`,
  name: index % 2 === 0 ? `Acme region ${index + 1}` : `Northwind team ${index + 1}`,
  agoMs: (index + 1) * DAY,
  ...(index === 1 && { reasonWords: ['Checks failing'] }),
  ...(index === 3 && { isInOtherWindow: true }),
  ...(index === 5 && { isUnread: true }),
}));

export const SWITCHER_SEEDS: Readonly<Record<SwitcherVariant, ReadonlyArray<OtherSeed>>> = {
  few: [NORTHWIND, ACME, CASCADIA],
  one: [],
  two: [NORTHWIND],
  long: [
    {
      id: 'long-spaces',
      name: 'Northwind Payments, everything that touches money in Europe and beyond',
      agoMs: HOUR,
      reasonWords: ['Run failed', 'Question for you', 'Checks failing'],
    },
    {
      id: 'long-word',
      name: 'northwind_internal_tools_and_everything_else_2026_archive',
      agoMs: DAY,
      isInOtherWindow: true,
    },
    {
      id: 'long-off',
      name: 'cascadia_maps_and_tiles_for_every_region_of_the_world',
      agoMs: 2 * DAY,
      isDisconnected: true,
    },
  ],
  many: [...MANY, CASCADIA],
  busy: [NORTHWIND, ACME],
  bar: [NORTHWIND, ACME, CASCADIA],
};
