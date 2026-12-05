export const DOCK_GRID_CAP = { columns: 4, rows: 2 } as const satisfies {
  readonly columns: number;
  readonly rows: number;
};

export const DOCK_BOTTOM_CAP = 2;

export const DOCK_BOTTOM_HEIGHT_PX = { min: 120, fallback: 280, pageMin: 240 } as const;
