import { useState } from 'react';
import { customProviderMark } from '@goodboy/core/providers';
import type { CustomProvider } from '@goodboy/types';
import { ConfirmPopover, ICON_SIZE, IconButton } from '@goodboy/ui';
import { Trash2 } from '@goodboy/ui/icons';
import { pluralize } from '../../../../shared/utils/pluralize';
import { useAppStore } from '../../../../store';
import { computerWord } from '../../../../shared/platform/computerWord';

type Props = {
  readonly provider: CustomProvider;
};

type HostParams = {
  readonly baseUrl: string;
};

const endpointHostOf = ({ baseUrl }: HostParams): string => new URL(baseUrl).host;

export const CustomProviderRow = ({ provider }: Props) => {
  const removeCustomProvider = useAppStore((state) => state.removeCustomProvider);
  const [isArmed, setIsArmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const count = provider.models.filter((model) => model.isEnabled).length;

  const remove = async () => {
    try {
      await removeCustomProvider({ id: provider.id });
    } catch {
      setError("Couldn't remove it. Try again.");
      setIsArmed(false);
    }
  };

  return (
    <li className="flex min-h-12 min-w-0 items-center gap-default px-2 py-1">
      <span aria-hidden className="flex w-4 shrink-0 justify-center text-ui text-muted-foreground">
        {customProviderMark({ name: provider.name })}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-ui text-foreground">{provider.name}</span>
        <span className="truncate text-meta text-muted-foreground">
          {pluralize(count, 'model')} · {endpointHostOf({ baseUrl: provider.baseUrl })}
        </span>
        {error === null ? null : <span className="text-meta text-danger">{error}</span>}
      </div>
      <ConfirmPopover
        role="danger"
        icon={<Trash2 size={ICON_SIZE.row} aria-hidden />}
        title={`Remove "${provider.name}"?`}
        description={`Removes the key from this ${computerWord()} and its models from the picker.`}
        confirmLabel={`Remove ${provider.name}`}
        isOpen={isArmed}
        onConfirm={remove}
        onCancel={() => setIsArmed(false)}
        trigger={() => (
          <IconButton
            icon={Trash2}
            label={`Remove ${provider.name}`}
            onClick={() => setIsArmed(true)}
          />
        )}
      />
    </li>
  );
};
