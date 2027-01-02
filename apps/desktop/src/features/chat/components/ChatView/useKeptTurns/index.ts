import { useRef, type ReactElement, type ReactNode } from 'react';
import { keptElementsOf, type KeptElements } from '../keptElementsOf';
import { splitTurns } from '../splitTurns';
import { turnKeyOf } from '../turnKeyOf';

type TurnParams = {
  readonly turnKey: string;
  readonly nodes: ReadonlyArray<ReactNode>;
};

type DrawParams = {
  readonly nodes: ReadonlyArray<ReactNode>;
  readonly starts: ReadonlySet<number>;
  readonly drawTurn: (params: TurnParams) => ReactElement;
};

type DrawTurns = (params: DrawParams) => ReadonlyArray<ReactNode>;

export const useKeptTurns = (): DrawTurns => {
  const keptRows = useRef<KeptElements>(new Map());
  const keptTurns = useRef<KeptElements>(new Map());
  return ({ nodes, starts, drawTurn }) => {
    const rows = keptElementsOf({ kept: keptRows.current, nodes });
    const turns = splitTurns({ nodes: rows, starts }).map((turn, index) =>
      drawTurn({ turnKey: `turn-${turnKeyOf({ nodes: turn }) ?? index}`, nodes: turn }),
    );
    return keptElementsOf({ kept: keptTurns.current, nodes: turns });
  };
};
