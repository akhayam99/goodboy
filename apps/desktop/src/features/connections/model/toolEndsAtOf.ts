import type { IntegrationBinding } from '@goodboy/types';

type Params = {
  readonly binding: IntegrationBinding | null | undefined;
};

export const toolEndsAtOf = ({ binding }: Params): string | null =>
  binding?.provider === 'gitlab' ? (binding.config.endsAt ?? null) : null;
