import { useState } from 'react';
import { Disclosure } from '@goodboy/ui';

const NEVER_INCLUDED: ReadonlyArray<string> = [
  'API keys and tokens',
  'Sign-ins for providers and tools',
  'Sessions, chats and transcripts',
  'Reports, wireframes and other artifacts',
  'Worktree folders',
  'Usage and spend history',
  'Notifications',
];

export const NeverIncluded = () => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Disclosure
      label={<span className="text-meta text-muted-foreground">Never included</span>}
      isOpen={isOpen}
      onToggle={() => setIsOpen((isNext) => !isNext)}
    >
      <ul className="flex flex-col gap-1 px-2 text-meta text-muted-foreground">
        {NEVER_INCLUDED.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </Disclosure>
  );
};
