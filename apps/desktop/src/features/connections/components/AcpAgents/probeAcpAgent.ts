import { invokeCommand } from '../../../../shared/lib/invokeCommand';

export type AcpProbeResult =
  | { readonly kind: 'ok'; readonly agentName: string | null }
  | { readonly kind: 'notFound' }
  | { readonly kind: 'notAcp' }
  | { readonly kind: 'noAnswer' }
  | { readonly kind: 'neverAsks' }
  | { readonly kind: 'authRequired'; readonly message: string }
  | { readonly kind: 'failed'; readonly message: string };

type Params = {
  readonly command: string;
  readonly args: ReadonlyArray<string>;
};

export const probeAcpAgent = ({ command, args }: Params): Promise<AcpProbeResult> =>
  invokeCommand<AcpProbeResult>('acp_agent_probe', { command, args });
