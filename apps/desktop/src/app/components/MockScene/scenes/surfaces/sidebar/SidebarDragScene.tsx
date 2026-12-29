import { useEffect, useState } from 'react';
import type { Session } from '@goodboy/types';
import { ShellFrame } from '../../shellChrome';
import { seedSidebarDrag } from './seedSidebarDrag';

export const SidebarDragScene = () => {
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => {
    setSession(seedSidebarDrag());
  }, []);
  if (session === null) {
    return null;
  }
  return (
    <ShellFrame
      session={session}
      hasOwnFrame
      main={<div className="min-h-0 min-w-0 flex-1 rounded-frame bg-background" />}
    />
  );
};
