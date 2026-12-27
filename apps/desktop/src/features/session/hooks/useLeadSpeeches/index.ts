import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { AgentId, TurnEvent } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { leadSpeechOf } from '../../work/leadSpeechOf';
import { readLeadSpeeches } from '../../work/readLeadSpeeches';
import type { LeadSpeech } from '../../work/workTypes';

type Params = {
  readonly views: ReadonlyArray<AutoTreeView>;
};

type Read = Readonly<{
  version: number;
  speech: LeadSpeech;
}>;

type SpeechParams = {
  readonly agentId: AgentId;
  readonly held: LeadSpeech | undefined;
};

type KeepParams = {
  readonly isRead: boolean;
  readonly speechOf: (params: SpeechParams) => LeadSpeech;
};

const SILENT: LeadSpeech = {
  texts: [],
  readMs: [],
  editMs: [],
  fromMs: null,
  missing: 'reading',
};

const NOT_READ = -1;

const NO_READS: ReadonlyMap<AgentId, Read> = new Map();

export const useLeadSpeeches = ({ views }: Params): ReadonlyMap<AgentId, LeadSpeech> => {
  const [reads, setReads] = useState(NO_READS);
  const readsRef = useRef(reads);
  readsRef.current = reads;
  const versions = useMemo(
    () => new Map(views.map(({ tree }) => [tree.rootAgentId, tree.updatedAt])),
    [views],
  );
  const whole = useDeferredValue(
    useAppStore(
      useShallow((state) => {
        const held: Record<AgentId, ReadonlyArray<TurnEvent>> = {};
        for (const agentId of versions.keys()) {
          const events = state.transcripts[agentId];
          if (events !== undefined && state.transcriptGaps[agentId] === undefined) {
            held[agentId] = events;
          }
        }
        return held;
      }),
    ),
  );
  const heldKey = Object.keys(whole).sort().join(' ');
  useEffect(() => {
    const inMemory = new Set(heldKey.split(' '));
    const due = [...versions].filter(
      ([agentId, version]) =>
        !inMemory.has(agentId) && readsRef.current.get(agentId)?.version !== version,
    );
    if (due.length === 0) {
      return;
    }
    let isCurrent = true;
    const keep = ({ speechOf, isRead }: KeepParams): void => {
      if (!isCurrent) {
        return;
      }
      setReads(
        (current) =>
          new Map([
            ...current,
            ...due.map(
              ([agentId, version]) =>
                [
                  agentId,
                  {
                    version: isRead ? version : NOT_READ,
                    speech: speechOf({ agentId, held: current.get(agentId)?.speech }),
                  },
                ] as const,
            ),
          ]),
      );
    };
    void readLeadSpeeches({ agentIds: due.map(([agentId]) => agentId) }).then(
      (speeches) =>
        keep({ isRead: true, speechOf: ({ agentId }) => speeches.get(agentId) ?? SILENT }),
      () =>
        keep({ isRead: false, speechOf: ({ held = SILENT }) => ({ ...held, missing: 'failed' }) }),
    );
    return () => {
      isCurrent = false;
    };
  }, [heldKey, versions]);
  return useMemo(
    () =>
      new Map(
        [...versions.keys()].map((agentId) => {
          const events = whole[agentId];
          return [
            agentId,
            events === undefined
              ? (reads.get(agentId)?.speech ?? SILENT)
              : leadSpeechOf({ events, missing: 'gone' }),
          ];
        }),
      ),
    [reads, versions, whole],
  );
};
