import type { CustomProviderId, IsoDateTime } from './ids';

export type { CustomProviderId } from './ids';
export type { CustomModel } from './model-catalog';

export type CustomProviderModel = {
  readonly id: string;
  readonly label: string;
  readonly isEnabled: boolean;
  readonly inputPerMtok: number | null;
  readonly outputPerMtok: number | null;
};

export type CustomProvider = {
  readonly id: CustomProviderId;
  readonly name: string;
  readonly baseUrl: string;
  readonly createdAt: IsoDateTime;
  readonly models: ReadonlyArray<CustomProviderModel>;
};
