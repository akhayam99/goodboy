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

type Versions = ReadonlyMap<AgentId, number>;

type Read = Readonly<{
  version: number;
  failedWith: Versions | null;
  speech: LeadSpeech;
}>;

type ReadsParams = {
  readonly current: ReadonlyMap<AgentId, Read>;
};

type SettleParams = {
  readonly next: (params: ReadsParams) => ReadonlyArray<readonly [AgentId, Read]>;
};

const SILENT: LeadSpeech = {
  texts: [],
  readMs: [],
  fromMs: null,
  missing: 'reading',
};

const NO_READS: ReadonlyMap<AgentId, Read> = new Map();

export const useLeadSpeeches = ({ views }: Params): ReadonlyMap<AgentId, LeadSpeech> => {
  const [reads, setReads] = useState(NO_READS);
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
  const goingRef = useRef(new Set<AgentId>());
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);
  useEffect(() => {
    const inMemory = new Set(heldKey.split(' '));
    const due = [...versions].filter(([agentId, version]) => {
      const read = reads.get(agentId);
      const isKnown =
        read?.version === version && (read.failedWith === null || read.failedWith === versions);
      return !inMemory.has(agentId) && !goingRef.current.has(agentId) && !isKnown;
    });
    if (due.length === 0) {
      return;
    }
    const agentIds = due.map(([agentId]) => agentId);
    for (const agentId of agentIds) {
      goingRef.current.add(agentId);
    }
    const settle = ({ next }: SettleParams) => {
      for (const agentId of agentIds) {
        goingRef.current.delete(agentId);
      }
      if (isMountedRef.current) {
        setReads((current) => new Map([...current, ...next({ current })]));
      }
    };
    void readLeadSpeeches({ agentIds }).then(
      (speeches) =>
        settle({
          next: () =>
            due.map(([agentId, version]) => [
              agentId,
              { version, failedWith: null, speech: speeches.get(agentId) ?? SILENT },
            ]),
        }),
      () =>
        settle({
          next: ({ current }) =>
            due.map(([agentId, version]) => [
              agentId,
              {
                version,
                failedWith: versions,
                speech: { ...(current.get(agentId)?.speech ?? SILENT), missing: 'failed' },
              },
            ]),
        }),
    );
  }, [heldKey, reads, versions]);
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
