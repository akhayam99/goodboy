import { Disclosure } from '@goodboy/ui';
import { useState } from 'react';
import type { BugAccount } from '../../../../bug/bugLookTypes';
import { LookAccountLines } from './LookAccountLines';

type Props = { readonly account: BugAccount };

export const LookSent = ({ account }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Disclosure
      label="What the agent got"
      isOpen={isOpen}
      onToggle={() => setIsOpen((wasOpen) => !wasOpen)}
    >
      <LookAccountLines account={account} />
    </Disclosure>
  );
};
