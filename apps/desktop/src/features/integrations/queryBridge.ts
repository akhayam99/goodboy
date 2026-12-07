import { invokeCommand } from '../../shared/lib/invokeCommand';

export const BASH_QUERY_INVOCATION = '"$GOODBOY_BIN" query';

export const isQueryBridgeServing = async (): Promise<boolean> => {
  try {
    return await invokeCommand<boolean>('query_bridge_serving');
  } catch {
    return false;
  }
};

type InvocationParams = {
  readonly provider: string;
};

export const queryBridgeInvocation = async ({ provider }: InvocationParams): Promise<string> => {
  try {
    return await invokeCommand<string>('query_bridge_invocation', { provider });
  } catch {
    return BASH_QUERY_INVOCATION;
  }
};
