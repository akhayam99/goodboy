export type StopKeyParams = {
  readonly id: string;
};

export const stopKeyOf = ({ id }: StopKeyParams): string => `${id}:stop`;
