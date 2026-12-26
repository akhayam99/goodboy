import { useCallback, useEffect, useRef, useState } from 'react';
import type { IntegrationCredentialId } from '@goodboy/types';
import { connectFailureOf } from '../../connectFailureOf';
import { AccountChangedError } from '../../../../store/slices/integrations/accountChangedError';
import type { ConnectKey } from '../../connectKey';
import type { ConnectPhase } from '../../connectPhase';
import type { ConnectProof } from '../../connectProof';
import { tokenShapeOf } from '../../tokenShapeOf';
import type { TokenOwner } from '../../tokenShapes';

const TYPING_DELAY_MS = 500;
const DONE_REST_MS = 1500;
const SECOND_MS = 1000;

type ProofParams<P extends ConnectProof> = {
  readonly proof: P;
};

type CheckParams = {
  readonly key: ConnectKey;
};

type SaveParams<P extends ConnectProof> = {
  readonly key: ConnectKey;
  readonly proof: P;
};

type Params<P extends ConnectProof> = {
  readonly owner: TokenOwner | null;
  readonly fieldsKey: string;
  readonly hasFields: boolean;
  readonly previousAccount: string | null;
  readonly isEmpty: (params: ProofParams<P>) => boolean;
  readonly shouldChoose: (params: ProofParams<P>) => boolean;
  readonly check: (params: CheckParams) => Promise<P>;
  readonly save: (params: SaveParams<P>) => Promise<void>;
  readonly onDone: () => void;
};

type Entry = {
  readonly key: ConnectKey | null;
  readonly delayMs: number;
};

type SettleParams<P extends ConnectProof> = {
  readonly proof: P;
  readonly isKept: boolean;
  readonly isOtherFine: boolean;
};

type EnterParams = {
  readonly next: Entry;
};

const EMPTY: Entry = { key: null, delayMs: 0 };

type SavedParams = {
  readonly credentialId: IntegrationCredentialId;
};

type ValueParams = {
  readonly value: string;
};

type TypedParams = ValueParams & {
  readonly delayMs: number;
};

const typedEntryOf = ({ value, delayMs }: TypedParams): Entry => {
  const secret = value.trim();
  return secret === '' ? EMPTY : { key: { kind: 'typed', secret }, delayMs };
};

export const useTokenConnect = <P extends ConnectProof>({
  owner,
  fieldsKey,
  hasFields,
  previousAccount,
  isEmpty,
  shouldChoose,
  check,
  save,
  onDone,
}: Params<P>) => {
  const [phase, setPhase] = useState<ConnectPhase<P>>({ kind: 'open' });
  const [entry, setEntry] = useState<Entry>(EMPTY);
  const attempt = useRef(0);
  const usedKey = useRef<ConnectKey | null>(null);
  const seenFields = useRef(fieldsKey);
  const live = useRef({ check, save, onDone, previousAccount, isEmpty, shouldChoose, owner });
  live.current = { check, save, onDone, previousAccount, isEmpty, shouldChoose, owner };

  useEffect(
    () => () => {
      attempt.current += 1;
      usedKey.current = null;
    },
    [],
  );

  const store = useCallback(async ({ proof }: ProofParams<P>): Promise<void> => {
    const key = usedKey.current;
    if (key === null) {
      return;
    }
    attempt.current += 1;
    const mine = attempt.current;
    setPhase({ kind: 'saving', proof });
    const outcome = await live.current.save({ key, proof }).then(
      () => 'saved' as const,
      (error: unknown) =>
        error instanceof AccountChangedError ? ('changed' as const) : ('notSaved' as const),
    );
    if (attempt.current !== mine) {
      return;
    }
    if (outcome !== 'saved') {
      setPhase({ kind: outcome, proof });
      return;
    }
    usedKey.current = null;
    setEntry(EMPTY);
    setPhase({ kind: 'done', proof });
  }, []);

  const settle = useCallback(
    async ({ proof, isKept, isOtherFine }: SettleParams<P>): Promise<void> => {
      const { previousAccount: before, isEmpty, shouldChoose } = live.current;
      if (!proof.isEnough && !isKept) {
        setPhase({ kind: 'weak', proof });
        return;
      }
      if (isEmpty({ proof })) {
        setPhase({ kind: 'empty', proof });
        return;
      }
      if (before !== null && before !== proof.accountKey && !isOtherFine) {
        setPhase({ kind: 'otherAccount', proof });
        return;
      }
      if (shouldChoose({ proof })) {
        setPhase({ kind: 'choosing', proof });
        return;
      }
      await store({ proof });
    },
    [store],
  );

  const start = useCallback(
    async ({ key }: CheckParams): Promise<void> => {
      attempt.current += 1;
      const mine = attempt.current;
      const shape = key.kind === 'typed' ? tokenShapeOf({ secret: key.secret }) : null;
      const isWrong =
        shape !== null && (shape.owner !== live.current.owner || shape.refusal !== undefined);
      if (shape !== null && isWrong) {
        usedKey.current = null;
        setPhase({ kind: 'foreign', shape });
        return;
      }
      usedKey.current = key;
      setPhase({ kind: 'checking' });
      try {
        const proof = await live.current.check({ key });
        if (attempt.current === mine) {
          await settle({ proof, isKept: false, isOtherFine: false });
        }
      } catch (error) {
        if (attempt.current === mine) {
          setPhase(connectFailureOf({ error }));
        }
      }
    },
    [settle],
  );

  const retry = useCallback((): void => {
    if (usedKey.current !== null) {
      void start({ key: usedKey.current });
    }
  }, [start]);

  useEffect(() => {
    const hasNewFields = seenFields.current !== fieldsKey;
    seenFields.current = fieldsKey;
    if (entry.key === null) {
      return;
    }
    const { key } = entry;
    if (hasNewFields) {
      attempt.current += 1;
      setPhase({ kind: 'paste' });
    }
    if (!hasFields) {
      return;
    }
    const timer = window.setTimeout(
      () => void start({ key }),
      hasNewFields ? TYPING_DELAY_MS : entry.delayMs,
    );
    return () => window.clearTimeout(timer);
  }, [entry, fieldsKey, hasFields, start]);

  const waitSeconds = phase.kind === 'waiting' ? phase.seconds : null;
  useEffect(() => {
    if (waitSeconds === null) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (waitSeconds <= 1) {
        retry();
        return;
      }
      setPhase({ kind: 'waiting', seconds: waitSeconds - 1 });
    }, SECOND_MS);
    return () => window.clearTimeout(timer);
  }, [waitSeconds, retry]);

  const isDone = phase.kind === 'done';
  useEffect(() => {
    if (!isDone) {
      return;
    }
    const timer = window.setTimeout(() => live.current.onDone(), DONE_REST_MS);
    return () => window.clearTimeout(timer);
  }, [isDone]);

  const enter = ({ next }: EnterParams): void => {
    attempt.current += 1;
    usedKey.current = null;
    setEntry(next);
    setPhase({ kind: 'paste' });
  };

  const isLocked = phase.kind === 'checking' || phase.kind === 'saving' || phase.kind === 'done';

  return {
    phase,
    isLocked,
    secret: entry.key?.kind === 'typed' ? entry.key.secret : '',
    savedId: entry.key?.kind === 'saved' ? entry.key.credentialId : null,
    type: ({ value }: ValueParams) =>
      enter({ next: typedEntryOf({ value, delayMs: TYPING_DELAY_MS }) }),
    paste: ({ value }: ValueParams) => enter({ next: typedEntryOf({ value, delayMs: 0 }) }),
    restart: () => enter({ next: EMPTY }),
    pickSaved: ({ credentialId }: SavedParams) =>
      enter({ next: { key: { kind: 'saved', credentialId }, delayMs: 0 } }),
    retry,
    keep: ({ proof }: ProofParams<P>) => void settle({ proof, isKept: true, isOtherFine: false }),
    takeOther: ({ proof }: ProofParams<P>) =>
      void settle({ proof, isKept: true, isOtherFine: true }),
    choose: ({ proof }: ProofParams<P>) => void store({ proof }),
    saveAgain: ({ proof }: ProofParams<P>) => void store({ proof }),
  };
};
