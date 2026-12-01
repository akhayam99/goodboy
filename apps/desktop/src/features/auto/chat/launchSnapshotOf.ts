import { isJsonRecord, listField, textField } from './readJson';

export type LaunchSnapshotKind = 'note' | 'result' | 'guidance' | 'image' | 'artifact';

export type LaunchSnapshotItem = Readonly<{
  kind: LaunchSnapshotKind;
  ref: string;
  label: string;
  detail: string | null;
}>;

export type GivenSnapshotKind = Exclude<LaunchSnapshotKind, 'note' | 'guidance'>;

export type GivenSnapshotItem = Readonly<
  Omit<LaunchSnapshotItem, 'kind'> & { kind: GivenSnapshotKind }
>;

const GIVEN_KINDS: ReadonlyArray<GivenSnapshotKind> = ['result', 'image', 'artifact'];

type KindParams = {
  readonly value: string | null;
};

const snapshotKindOf = ({ value }: KindParams): GivenSnapshotKind | null =>
  GIVEN_KINDS.find((kind) => kind === value) ?? null;

type Params = {
  readonly snapshot: unknown;
};

export const launchSnapshotOf = ({ snapshot }: Params): ReadonlyArray<GivenSnapshotItem> | null => {
  if (!isJsonRecord(snapshot) || !Array.isArray(snapshot['items'])) {
    return null;
  }
  const items: Array<GivenSnapshotItem> = [];
  for (const [index, entry] of listField({ source: snapshot, key: 'items' }).entries()) {
    const kind = snapshotKindOf({ value: textField({ source: entry, key: 'kind' }) });
    const label = textField({ source: entry, key: 'label' });
    if (kind === null || label === null) {
      continue;
    }
    items.push({
      kind,
      ref: textField({ source: entry, key: 'ref' }) ?? `${kind}-${index}`,
      label,
      detail: textField({ source: entry, key: 'detail' }),
    });
  }
  return items;
};
