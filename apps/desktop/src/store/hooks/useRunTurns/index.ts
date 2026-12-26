import { useShallow } from 'zustand/react/shallow';
import type { TurnState } from '@goodboy/types';
import { runTurnsOf } from '../../../features/auto/runTurnsOf';
import { useAppStore } from '../../index';
import type { WorkLead } from '../../slices/work/state';

type Params = {
  readonly leads: ReadonlyArray<WorkLead>;
};

export const useRunTurns = ({ leads }: Params): Readonly<Record<string, TurnState | undefined>> =>
  useAppStore(
    useShallow((state) =>
      runTurnsOf({ views: leads.map((lead) => lead.view), turns: state.agentTurnState }),
    ),
  );
