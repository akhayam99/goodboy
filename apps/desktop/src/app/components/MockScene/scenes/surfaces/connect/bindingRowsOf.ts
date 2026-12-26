import type { IntegrationBinding } from '@goodboy/types';
import type { IpcHandler } from '../../sceneIpcAnswer';
import { payloadString, payloadStrings } from '../../audit/ipcPayload';

type Params = {
  readonly payload: Parameters<IpcHandler>[1];
  readonly bindings: ReadonlyArray<IntegrationBinding>;
};

const TABLE = 'FROM integration_bindings';

export const bindingRowsOf = ({ payload, bindings }: Params) => {
  if (payloadString({ payload, key: 'sql' })?.includes(TABLE) !== true) {
    return undefined;
  }
  const [, provider] = payloadStrings({ payload, key: 'params' });
  return bindings
    .filter((binding) => provider === undefined || binding.provider === provider)
    .map((binding) => ({
      id: binding.id,
      workspace_id: binding.workspaceId,
      project_id: binding.projectId,
      provider: binding.provider,
      credential_id: binding.credentialId,
      config: JSON.stringify(binding.config),
      created_at: Date.parse(binding.createdAt),
      updated_at: Date.parse(binding.updatedAt),
    }));
};
