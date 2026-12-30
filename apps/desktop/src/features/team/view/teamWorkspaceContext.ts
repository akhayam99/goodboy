import type { WorkspaceId } from '@goodboy/types';
import { createContext } from 'react';

export const TeamWorkspaceContext = createContext<WorkspaceId | null>(null);
