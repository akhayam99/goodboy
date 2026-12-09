import { useState } from 'react';
import type { ProviderId } from '@goodboy/types';
import { Band, Disclosure } from '@goodboy/ui';
import { permissionRows } from './permissionRows';
import { PermissionsGroup } from './PermissionsGroup';

type Props = {
  readonly providerId: ProviderId;
};

const LABEL = 'Permissions';

export const PermissionsFold = ({ providerId }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const rows = permissionRows({ providerId });
  return (
    <Band variant="card" ariaLabel={LABEL}>
      <Disclosure
        label={<span className="min-w-0 flex-1 truncate text-ui text-foreground">{LABEL}</span>}
        isOpen={isOpen}
        onToggle={() => setIsOpen((wasOpen) => !wasOpen)}
      >
        <PermissionsGroup rows={rows} />
      </Disclosure>
    </Band>
  );
};
