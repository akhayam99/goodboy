import type { PaneZone } from './paneZoneAt';

type Params = {
  readonly zone: PaneZone | null;
};

export const paneZoneKeyOf = ({ zone }: Params): string => {
  if (zone === null) {
    return '';
  }
  return zone.kind === 'swap' ? `${zone.targetId}:centre` : `${zone.anchorId}:${zone.side}`;
};
