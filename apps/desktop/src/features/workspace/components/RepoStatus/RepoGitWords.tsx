import { useState } from 'react';
import { Disclosure } from '@goodboy/ui';

type Props = {
  readonly words: string;
};

export const RepoGitWords = ({ words }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Disclosure
      label={<span className="text-meta text-muted-foreground">What git said</span>}
      isOpen={isOpen}
      onToggle={() => setIsOpen((wasOpen) => !wasOpen)}
      triggerClassName="self-start"
    >
      <p className="min-w-0 whitespace-pre-wrap wrap-anywhere text-meta text-muted-foreground">
        {words}
      </p>
    </Disclosure>
  );
};
