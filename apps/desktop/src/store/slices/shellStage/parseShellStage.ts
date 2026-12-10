import { paneLeavesOf, paneNormalized, type PaneNode } from '@goodboy/ui';

type Params = {
  readonly raw: string | null;
};

type NodeParams = {
  readonly value: unknown;
};

type WeightsParams = {
  readonly value: unknown;
};

const isWeights = ({ value }: WeightsParams): boolean =>
  Array.isArray(value) &&
  value.every((weight) => typeof weight === 'number' && Number.isFinite(weight) && weight >= 0);

const stageNodeOf = ({ value }: NodeParams): PaneNode | null => {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const kind: unknown = Reflect.get(value, 'kind');
  if (kind === 'leaf') {
    const id: unknown = Reflect.get(value, 'id');
    return typeof id === 'string' && id !== '' ? { kind: 'leaf', id } : null;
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
  if (typeof parsed !== 'object' || parsed === null || Reflect.get(parsed, 'v') !== 1) {
    return null;
  }
  const node = stageNodeOf({ value: Reflect.get(parsed, 'tree') });
  if (node === null) {
    return null;
  }
  const normal = paneNormalized({ node });
  const ids = paneLeavesOf({ tree: normal }).map((leaf) => leaf.id);
  if (ids.length < 2 || new Set(ids).size !== ids.length) {
    return null;
  }
  return normal;
};
