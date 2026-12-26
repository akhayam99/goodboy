import { useState, type ReactNode } from 'react';
import { Disclosure } from '@goodboy/ui';

type Props = {
  readonly label: string;
  readonly note?: string | null;
  readonly isOpenAtStart?: boolean;
  readonly children: ReactNode;
};

export const SettingsFold = ({ label, note = null, isOpenAtStart = false, children }: Props) => {
  const [isOpen, setIsOpen] = useState(isOpenAtStart);
  return (
    <Disclosure
      isOpen={isOpen}
      onToggle={() => setIsOpen((wasOpen) => !wasOpen)}
      triggerClassName="min-h-8"
      label={
        <>
          <span className="min-w-0 flex-1 truncate text-foreground">{label}</span>
          {note === null ? null : (
            <span className="shrink-0 tabular-nums text-meta text-faint-foreground">{note}</span>
          )}
        </>
      }
    >
      <div className="flex min-w-0 flex-col gap-tight py-1">{children}</div>
    </Disclosure>
  );
};
