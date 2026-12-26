import { publishOfResult, pullRequestOfResult } from '@goodboy/core/auto';
import type { AutoGrantKind } from '@goodboy/db';
import type { AutoDelegationId, AutoTreeId } from '@goodboy/types';
import type { AutoTreeView } from '../../../slices/auto-view/state';
import { latestMergeOf } from './latestMergeOf';
import { leadAskIdOf } from './leadAskIdOf';
import { isMergeUnanswered } from './mergeHold/isMergeUnanswered';

export type LeadAskKind = 'start' | 'push' | 'merge' | 'branch_ended' | AutoGrantKind;

export type LeadAsk = Readonly<{
  id: string;
  kind: LeadAskKind;
  treeId: AutoTreeId;
  delegationId: AutoDelegationId | null;
  subject: string;
}>;

const CLOSED_PHASES: ReadonlySet<string> = new Set(['stopping', 'stopped', 'finished']);

type Params = {
  readonly view: AutoTreeView;
};

export const leadAsksOf = ({ view }: Params): ReadonlyArray<LeadAsk> => {
  const { tree } = view;
  if (tree.stopState !== 'none' || CLOSED_PHASES.has(tree.phase)) {
    return [];
  }
  const fromDelegations = view.delegations.flatMap((delegation): ReadonlyArray<LeadAsk> => {
    if (delegation.generation !== tree.generation) {
      return [];
    }
    if (delegation.state === 'awaiting_confirm') {
      return [
        {
          id: leadAskIdOf({ ref: { kind: 'start', delegationId: delegation.id } }),
          kind: 'start',
          treeId: tree.id,
          delegationId: delegation.id,
          subject: delegation.role,
        },
      ];
    }
    const publish = publishOfResult({ result: delegation.result });
    if (delegation.state !== 'settled' || publish?.state !== 'awaiting_confirm') {
      return [];
    }
    return [
      {
        id: leadAskIdOf({
          ref: { kind: 'push', delegationId: delegation.id, sha: publish.sha ?? '' },
        }),
        kind: 'push',
        treeId: tree.id,
        delegationId: delegation.id,
        subject: publish.branch ?? '',
      },
    ];
  });
  const fromMerges = view.delegations.flatMap((delegation): ReadonlyArray<LeadAsk> => {
    const record = pullRequestOfResult({ result: delegation.result });
    if (
      view.mergedHold != null ||
      delegation.generation !== tree.generation ||
      record?.merge === undefined ||
      !isMergeUnanswered({ merge: record.merge }) ||
      record.number === null
    ) {
      return [];
    }
    const { mountId, number, merge } = record;
    const latest = latestMergeOf({ delegations: view.delegations, mountId, number });
    if (latest?.delegation.id !== delegation.id) {
      return [];
    }
    return [
      {
        id: leadAskIdOf({
          ref: { kind: 'merge', delegationId: delegation.id, sha: merge.sha },
        }),
        kind: 'merge',
        treeId: tree.id,
        delegationId: delegation.id,
        subject: `#${number}`,
      },
    ];
  });
  const heldRecords = view.delegations
    .filter(
      (delegation) => delegation.state === 'settled' && delegation.generation === tree.generation,
    )
    .map((delegation) => pullRequestOfResult({ result: delegation.result }));
  const heldGrantIds = new Set(heldRecords.map((record) => record?.grantId));
  const unclaimedGrantIds = new Set(
    heldRecords
      .filter((record) => record?.state === 'awaiting_confirm')
      .map((record) => record?.grantId),
  );
  const fromGrants = (view.grantAsks ?? [])
    .filter(
      (grant) =>
        grant.isCurrent &&
        (grant.state === 'asked' ||
          (grant.kind === 'pull_request' &&
            grant.state === 'allowed' &&
            unclaimedGrantIds.has(grant.id))),
    )
    .filter((grant) => grant.kind !== 'pull_request' || heldGrantIds.has(grant.id))
    .map((grant): LeadAsk => ({
      id: leadAskIdOf({ ref: { kind: 'grant', grantId: grant.id } }),
      kind: grant.kind,
      treeId: tree.id,
      delegationId: grant.delegationId,
      subject: grant.subject,
    }));
  const fromHold: ReadonlyArray<LeadAsk> =
    view.mergedHold == null
      ? []
      : [
          {
            id: `branch_ended:${tree.id}`,
            kind: 'branch_ended',
            treeId: tree.id,
            delegationId: null,
            subject: view.mergedHold.endedAs,
          },
        ];
  const seen = new Set<string>();
  return [...fromDelegations, ...fromMerges, ...fromGrants, ...fromHold].filter((ask) => {
    if (seen.has(ask.id)) {
      return false;
    }
    seen.add(ask.id);
    return true;
  });
};
