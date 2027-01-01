import {
  paneLeavesOf,
  paneNormalized,
  paneRemove,
  paneRemoveTool,
  paneToolsOf,
  type PaneNode,
} from '@goodboy/ui';
import { paneIsGridOf, paneIsPlaceId } from '@goodboy/ui/pane-grid';
import { stageGuestKeyOf } from './stageGuestKeyOf';
import { stagePlaceIdOf } from './stagePlaceIdOf';

type Params = {
  readonly raw: string | null;
};

type NodeParams = {
  readonly value: unknown;
};

type WeightsParams = {
  readonly value: unknown;
};

type VersionParams = {
  readonly version: unknown;
};

const isWeights = ({ value }: WeightsParams): boolean =>
  Array.isArray(value) &&
  value.every((weight) => typeof weight === 'number' && Number.isFinite(weight) && weight >= 0);

const isKnownVersion = ({ version }: VersionParams): boolean =>
  version === 1 || version === 2 || version === 3;

const stageNodeOf = ({ value }: NodeParams): PaneNode | null => {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const kind: unknown = Reflect.get(value, 'kind');
  if (kind === 'leaf') {
    const id: unknown = Reflect.get(value, 'id');
    return typeof id === 'string' && id !== '' ? { kind: 'leaf', id } : null;
  }
  if (kind === 'tool') {
    const key: unknown = Reflect.get(value, 'key');
    return typeof key === 'string' && key !== '' ? { kind: 'tool', key } : null;
  }
  const axis: unknown = Reflect.get(value, 'axis');
  const weights: unknown = Reflect.get(value, 'weights');
  const children: unknown = Reflect.get(value, 'children');
  if (
    kind !== 'split' ||
    (axis !== 'row' && axis !== 'column') ||
    !isWeights({ value: weights }) ||
    !Array.isArray(weights) ||
    !Array.isArray(children) ||
    children.length < 2 ||
    children.length !== weights.length
  ) {
    return null;
  }
  const parsed = children.map((child: unknown) => stageNodeOf({ value: child }));
  const kept = parsed.filter((child): child is PaneNode => child !== null);
  if (kept.length !== parsed.length) {
    return null;
  }
  return { kind: 'split', axis, weights, children: kept };
};

export const parseShellStage = ({ raw }: Params): PaneNode | null => {
  if (raw === null) {
    return null;
  }
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = null;
  }
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !isKnownVersion({ version: Reflect.get(parsed, 'v') })
  ) {
    return null;
  }
  const node = stageNodeOf({ value: Reflect.get(parsed, 'tree') });
  if (node === null) {
    return null;
  }
  const normal = paneNormalized({ node });
  const strangers = paneToolsOf({ tree: normal }).filter(
    (tool) => !stageGuestKeyOf({ key: tool.key }),
  );
  const known = strangers.reduce<PaneNode | null>(
    (tree, tool) => (tree === null ? null : paneRemoveTool({ tree, key: tool.key })),
    normal,
  );
  const visible = paneLeavesOf({ tree: known })
    .filter(({ id }) => paneIsPlaceId({ id }) && stagePlaceIdOf({ id }) === null)
    .reduce<PaneNode | null>(
      (tree, { id }) => (tree === null ? null : paneRemove({ tree, id })),
      known,
    );
  if (visible === null) {
    return null;
  }
  const ids = paneLeavesOf({ tree: visible }).map((leaf) => leaf.id);
  const keys = paneToolsOf({ tree: visible }).map((tool) => tool.key);
  const isRepeated = new Set(ids).size !== ids.length || new Set(keys).size !== keys.length;
  if (isRepeated || !paneIsGridOf({ tree: visible })) {
    return null;
  }
  return visible;
};
