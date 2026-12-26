import type { SlotKey } from '@goodboy/core/context';

type SlotResult = {
  readonly key: SlotKey;
  readonly previousValue: string | null;
  readonly wasChanged: boolean;
  readonly hasConflict: boolean;
};

type Params = {
  readonly results: ReadonlyArray<SlotResult>;
};

type SlotChanges = {
  readonly changedSlots: ReadonlySet<SlotKey>;
  readonly changedKeys: ReadonlyArray<SlotKey>;
};

export const slotChangesOf = ({ results }: Params): SlotChanges => ({
  changedSlots: new Set(
    results.filter((result) => result.wasChanged && !result.hasConflict).map(({ key }) => key),
  ),
  changedKeys: results.filter((result) => result.previousValue !== null).map(({ key }) => key),
});
