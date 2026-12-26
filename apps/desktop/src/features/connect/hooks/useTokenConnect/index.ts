import { useCallback, useEffect, useRef, useState } from 'react';
import type { IntegrationCredentialId } from '@goodboy/types';
import { AccountChangedError } from '../../../../store/slices/integrations/accountChangedError';
import { connectFailureOf } from '../../connectFailureOf';
import type { ConnectKey } from '../../connectKey';
import type { ConnectPhase } from '../../connectPhase';
import type { ConnectProof } from '../../connectProof';
import { keyRefusalOf } from '../../keyRefusalOf';
import type { TokenOwner } from '../../tokenShapes';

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
  readonly owner: TokenOwner;
  readonly fieldsKey: string;
  readonly hasFields: boolean;
  readonly hasSettledFields: boolean;
  readonly previousAccount: string | null;
  readonly isEmpty: (params: ProofParams<P>) => boolean;
  readonly shouldChoose: (params: ProofParams<P>) => boolean;
  readonly check: (params: CheckParams) => Promise<P>;
  readonly save: (params: SaveParams<P>) => Promise<void>;
  readonly onDone: () => void;
};

type Entry = {
  readonly key: ConnectKey | null;
  readonly isPressed: boolean;
};

type Used = {
  readonly key: ConnectKey;
  readonly fieldsKey: string;
};

type SettleParams<P extends ConnectProof> = {
  readonly proof: P;
  readonly isKept: boolean;
  readonly isOtherFine: boolean;
};

type EnterParams = {
  readonly next: Entry;
};

type SavedParams = {
  readonly credentialId: IntegrationCredentialId;
};

type ValueParams = {
  readonly value: string;
};

const EMPTY: Entry = { key: null, isPressed: false };

export const useTokenConnect = <P extends ConnectProof>({
  owner,
  fieldsKey,
  hasFields,
  hasSettledFields,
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
  const used = useRef<Used | null>(null);
  const seenFields = useRef(fieldsKey);
  const now = {
    owner,
    fieldsKey,
    hasFields,
    hasSettledFields,
    previousAccount,
    isEmpty,
    shouldChoose,
    check,
    save,
    onDone,
  };
  const live = useRef(now);
  live.current = now;

  useEffect(
    () => () => {
      attempt.current += 1;
      used.current = null;
    },
    [],
  );

  const store = useCallback(async ({ proof }: ProofParams<P>): Promise<void> => {
    const key = used.current?.key ?? null;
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
    used.current = null;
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
      const { fieldsKey, hasFields, check, owner } = live.current;
      if (!hasFields) {
        return;
      }
      attempt.current += 1;
      const mine = attempt.current;
      const refusal = key.kind === 'typed' ? keyRefusalOf({ secret: key.secret, owner }) : null;
      if (refusal !== null) {
        used.current = null;
        setPhase(refusal);
        return;
      }
      used.current = { key, fieldsKey };
      setPhase({ kind: 'checking' });
      try {
        const proof = await check({ key });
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
    const last = used.current;
    if (last !== null && last.fieldsKey === live.current.fieldsKey) {
      void start({ key: last.key });
    }
  }, [start]);

  useEffect(() => {
    const hasNewFields = seenFields.current !== fieldsKey;
    seenFields.current = fieldsKey;
    if (hasNewFields && entry.key !== null) {
      attempt.current += 1;
      used.current = null;
      setPhase({ kind: 'paste' });
    }
  }, [fieldsKey, entry]);

  useEffect(() => {
    if (entry.key !== null && entry.isPressed && live.current.hasSettledFields) {
      void start({ key: entry.key });
    }
  }, [entry, start]);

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
    used.current = null;
    setEntry(next);
    setPhase({ kind: 'paste' });
  };

  const paste = ({ value }: ValueParams): void => {
    const secret = value.trim();
    if (secret === '') {
      enter({ next: EMPTY });
      return;
    }
    const refusal = keyRefusalOf({ secret, owner });
    if (refusal !== null) {
      enter({
        next:
          refusal.kind === 'foreign' ? { key: { kind: 'typed', secret }, isPressed: false } : EMPTY,
      });
      setPhase(refusal);
      return;
    }
    enter({ next: { key: { kind: 'typed', secret }, isPressed: true } });
  };

  const type = ({ value }: ValueParams): void => {
    const secret = value.trim();
    enter({ next: secret === '' ? EMPTY : { key: { kind: 'typed', secret }, isPressed: false } });
  };

  const submit = (): void => {
    if (entry.key !== null && !isLocked) {
      void start({ key: entry.key });
    }
  };

  const isLocked = phase.kind === 'checking' || phase.kind === 'saving' || phase.kind === 'done';

  return {
    phase,
    isLocked,
    hasKey: entry.key !== null,
    secret: entry.key?.kind === 'typed' ? entry.key.secret : '',
    savedId: entry.key?.kind === 'saved' ? entry.key.credentialId : null,
    type,
    paste,
    submit,
    restart: () => enter({ next: EMPTY }),
    pickSaved: ({ credentialId }: SavedParams) =>
      enter({ next: { key: { kind: 'saved', credentialId }, isPressed: true } }),
    retry,
    keep: ({ proof }: ProofParams<P>) => void settle({ proof, isKept: true, isOtherFine: false }),
    takeOther: ({ proof }: ProofParams<P>) =>
      void settle({ proof, isKept: true, isOtherFine: true }),
    choose: ({ proof }: ProofParams<P>) => void store({ proof }),
    saveAgain: ({ proof }: ProofParams<P>) => void store({ proof }),
  };
};
