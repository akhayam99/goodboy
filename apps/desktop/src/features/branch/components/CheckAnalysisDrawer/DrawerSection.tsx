import { useState, type ReactNode } from 'react';
import { Disclosure } from '@goodboy/ui';

type Props = {
  readonly label: string;
  readonly isCollapsible: boolean;
  readonly children: ReactNode;
};

export const DrawerSection = ({ label, isCollapsible, children }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  if (!isCollapsible) {
    return (
      <section className="flex min-w-0 flex-col gap-tight">
        <h3 className="text-ui text-foreground">{label}</h3>
        <div className="flex min-w-0 flex-col gap-default">{children}</div>
      </section>
    );
  }
  return (
    <Disclosure
      label={<span className="text-ui text-foreground">{label}</span>}
      isOpen={isOpen}
      onToggle={() => setIsOpen((wasOpen) => !wasOpen)}
    >
      <div className="flex min-w-0 flex-col gap-default py-2">{children}</div>
    </Disclosure>
  );
};
