import { createContext, type ReactNode } from 'react';

type DoorParams = {
  readonly repo: string | null;
  readonly onDone: () => void;
  readonly onClose: () => void;
};

export type GithubDoor = (params: DoorParams) => ReactNode;

export const GithubDoorContext = createContext<GithubDoor | null>(null);
