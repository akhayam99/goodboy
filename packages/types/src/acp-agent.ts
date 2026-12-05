import type { AcpAgentId, IsoDateTime } from './ids';

export type { AcpAgentId } from './ids';
export type { AcpModel } from './model-catalog';

export type AcpAgent = {
  readonly id: AcpAgentId;
  readonly name: string;
  readonly command: string;
  readonly args: ReadonlyArray<string>;
  readonly createdAt: IsoDateTime;
};
