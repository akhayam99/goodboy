import type { DockGridSpec } from '../dockGridSpec';

type Params = {
  readonly spec: DockGridSpec | null;
  readonly isDockShown: boolean;
  readonly isDetailShown: boolean;
  readonly mode: string;
};

export const dockLayoutSignatureOf = ({ spec, isDockShown, isDetailShown, mode }: Params): string =>
  [
    isDockShown,
    isDetailShown,
    mode,
    spec?.maximized ?? '',
    spec?.columns.map((column) => column.map((cell) => cell.key).join('+')).join('|') ?? '',
    spec?.bottom?.cells.map((cell) => cell.key).join(',') ?? '',
  ].join('/');
