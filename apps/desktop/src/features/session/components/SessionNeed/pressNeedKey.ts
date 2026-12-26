type PressParams = {
  readonly key: string;
  readonly hasModifier: boolean;
};

export type PressNeedKey = (params: PressParams) => boolean;
