import { paneMinSizeOf } from './paneMinSizeOf';
import type { PaneSplit } from './paneTree';

type Params = {
  readonly node: PaneSplit;
  readonly room: number;
};

type Share = {
  readonly weight: number;
  readonly min: number;
};

type ShareParams = {
  readonly share: Share;
};

export const paneSharesOf = ({ node, room }: Params): ReadonlyArray<number> => {
  const shares: ReadonlyArray<Share> = node.children.map((child, index) => ({
    weight: node.weights[index] ?? 0,
    min: room <= 0 ? 0 : paneMinSizeOf({ tree: child, axis: node.axis }) / room,
  }));
  if (shares.reduce((sum, share) => sum + share.min, 0) > 1) {
    return shares.map((share) => share.weight);
  }
  const held = new Set<Share>();
  for (let pass = 0; pass < shares.length; pass += 1) {
    const free = shares.filter((share) => !held.has(share));
    const left = 1 - [...held].reduce((sum, share) => sum + share.min, 0);
    const total = free.reduce((sum, share) => sum + share.weight, 0);
    const sizeOf = ({ share }: ShareParams): number =>
      total > 0 ? (left * share.weight) / total : left / free.length;
    const short = free.filter((share) => sizeOf({ share }) < share.min);
    if (short.length === 0) {
      return shares.map((share) => (held.has(share) ? share.min : sizeOf({ share })));
    }
    short.forEach((share) => held.add(share));
  }
  return shares.map((share) => share.min);
};
