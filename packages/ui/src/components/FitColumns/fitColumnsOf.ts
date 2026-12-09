import { fitNeedOf } from './fitNeedOf';

export type FitColumn = {
  readonly key: string;
  readonly track: string;
  readonly minPx: number;
  readonly priority: number;
  readonly isRequired?: boolean;
};

type Params = {
  readonly columns: ReadonlyArray<FitColumn>;
  readonly width: number | null;
  readonly gapPx: number;
  readonly edgePx: number;
};

export const fitColumnsOf = ({ columns, width, gapPx, edgePx }: Params): ReadonlyArray<string> => {
  if (width === null) {
    return columns.map((column) => column.key);
  }
  const shown = [...columns];
  while (fitNeedOf({ columns: shown, gapPx, edgePx }) > width) {
    const weakest = shown
      .filter((column) => column.isRequired !== true)
      .reduce<FitColumn | null>(
        (lowest, column) =>
          lowest === null || column.priority < lowest.priority ? column : lowest,
        null,
      );
    if (weakest === null) {
      break;
    }
    shown.splice(shown.indexOf(weakest), 1);
  }
  return shown.map((column) => column.key);
};
