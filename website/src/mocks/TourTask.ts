import type { AppBrandId } from './generated/icons';

export type TourTask = {
  readonly id: string;
  readonly source: AppBrandId;
  readonly tool: string;
  readonly ref: string;
  readonly title: string;
  readonly isPicked: boolean;
};
