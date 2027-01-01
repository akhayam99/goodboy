import { useEffect, useMemo, useState } from 'react';
import { validateGithubRepoName, type GithubRepoVisibility } from '@goodboy/core/github';
import type { FirstCommitPlan, Project } from '@goodboy/types';
import type { HistorySecret } from '../../../../shared/lib/folderPublish/publishPlan';
import { useAppStore } from '../../../../store';
import type {
  PublishFailure,
  PublishProjectParams,
  PublishRemote,
} from '../../../../store/slices/bootstrap/publishProject/publishTypes';
import { hasListChanged, type AgreedList } from '../hasListChanged';
import { heldKeyOf } from '../heldKeyOf';
import { offeredChoiceOf } from '../offeredChoiceOf';
import { publishGapOf } from '../publishGapOf';
import { publishFilesOf, type PublishFiles } from '../publishFilesOf';
import { useLookedAt, type LookedAtModel } from '../useLookedAt';
import { usePublishPlan, type PublishPlanModel } from '../usePublishPlan';

export type PublishWhere = 'github' | 'address';

type PublishedParams = {
  readonly remoteUrl: string;
};

type Params = {
  readonly project: Project;
  readonly onPublished: (params: PublishedParams) => void;
};

type KeyParams = {
  readonly key: string;
};

type Fields = {
  readonly repoName: string;
  readonly visibility: GithubRepoVisibility | null;
  readonly address: string;
  readonly authorName: string;
  readonly authorEmail: string;
};

type PatchParams = {
  readonly patch: Partial<Fields>;
};

type PickParams = {
  readonly where: PublishWhere;
};

export type PublishChange = 'before' | 'after-commit';

export type PublishForm = {
  readonly where: PublishWhere;
  readonly pickWhere: (params: PickParams) => void;
  readonly fields: Fields;
  readonly patch: (params: PatchParams) => void;
  readonly nameProblem: string | null;
  readonly plan: PublishPlanModel;
  readonly files: PublishFiles | null;
  readonly included: ReadonlyArray<string>;
  readonly leftOut: ReadonlyArray<string>;
  readonly toggle: (params: KeyParams) => void;
  readonly looked: LookedAtModel;
  readonly failure: PublishFailure | null;
  readonly changed: PublishChange | null;
  readonly isBusy: boolean;
  readonly isOnline: boolean;
  readonly hasCreated: boolean;
  readonly gap: string | null;
  readonly publish: (() => void) | null;
  readonly retry: (() => void) | null;
};

type AuthorParams = {
  readonly plan: FirstCommitPlan;
  readonly fields: Fields;
};

type FromParams = {
  readonly failure: PublishFailure | null;
};

type KeepParams = {
  readonly remoteUrl: string | null;
};

type SettleParams = {
  readonly failed: PublishFailure;
};

type RunParams = {
  readonly request: Omit<PublishProjectParams, 'projectId'>;
};

const EMAIL = /^[^\s@<>]+@[^\s@<>]+$/;

const NO_SECRETS: ReadonlyArray<HistorySecret> = [];

const canUseAuthor = ({ plan, fields }: AuthorParams): boolean =>
  !plan.author.isFallback ||
  (/^[^<>]+$/.test(fields.authorName.trim()) && EMAIL.test(fields.authorEmail.trim()));

const fromOf = ({ failure }: FromParams): PublishProjectParams['from'] => {
  if (failure?.step === 'head') {
    return 'push';
  }
  return failure?.step === 'finish' ? 'finish' : undefined;
};

export const usePublishForm = ({ project, onPublished }: Params): PublishForm => {
  const publishProject = useAppStore((state) => state.publishProject);
  const githubStatus = useAppStore((state) => state.githubStatus);
  const refreshGithubStatus = useAppStore((state) => state.refreshGithubStatus);
  const offlineAddress = useAppStore((state) => {
    const probe = state.folderGit[project.id];
    return probe === undefined || probe.hasRemoteBranch ? null : probe.remoteUrl;
  });
  const plan = usePublishPlan({ path: project.rootPath });
  const looked = useLookedAt({ secrets: plan.plan?.historySecrets ?? NO_SECRETS });
  const [picked, setPicked] = useState<PublishWhere | null>(null);
  const [fields, setFields] = useState<Fields>({
    repoName: project.name,
    visibility: null,
    address: offlineAddress ?? '',
    authorName: '',
    authorEmail: '',
  });
  const [included, setIncluded] = useState<ReadonlyArray<string>>([]);
  const [leftOut, setLeftOut] = useState<ReadonlyArray<string>>([]);
  const [failure, setFailure] = useState<PublishFailure | null>(null);
  const [agreed, setAgreed] = useState<AgreedList | null>(null);
  const [wasCommitted, setWasCommitted] = useState(false);
  const [hasCreated, setHasCreated] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    if (githubStatus === null) {
      void refreshGithubStatus();
    }
  }, [githubStatus, refreshGithubStatus]);

  const nameCheck = useMemo(
    () => validateGithubRepoName({ name: fields.repoName }),
    [fields.repoName],
  );
  const files = useMemo(
    () => (plan.plan === null ? null : publishFilesOf({ plan: plan.plan, included, leftOut })),
    [included, leftOut, plan.plan],
  );
  const hasNoGithub = githubStatus?.available === false;
  const where = picked ?? (hasNoGithub || offlineAddress !== null ? 'address' : 'github');
  const isSignedIn = githubStatus?.available === true && githubStatus.mode !== 'absent';
  const from = fromOf({ failure });
  const isOnline = from !== undefined;

  const remoteOf = (): PublishRemote | null => {
    if (where === 'address') {
      const url = fields.address.trim();
      return url === '' ? null : { kind: 'address', url };
    }
    if (!isSignedIn || nameCheck.kind !== 'ok' || fields.visibility === null) {
      return null;
    }
    return {
      kind: 'github',
      name: nameCheck.name,
      visibility: fields.visibility,
      owner: githubStatus.user ?? null,
    };
  };

  const keepRepository = ({ remoteUrl }: KeepParams): void => {
    if (remoteUrl !== null && where === 'github') {
      setFields((current) => ({ ...current, address: remoteUrl }));
      setPicked('address');
      setHasCreated(true);
    }
  };

  const settle = async ({ failed }: SettleParams): Promise<void> => {
    setFailure(failed);
    keepRepository({ remoteUrl: failed.remoteUrl });
    looked.keep({ lookedAt: failed.lookedAt ?? [] });
    if (failed.step !== 'head' && failed.step !== 'finish') {
      await plan.reload();
    }
  };

  const run = async ({ request }: RunParams): Promise<void> => {
    setIsBusy(true);
    setFailure(null);
    setWasCommitted(false);
    try {
      const result = await publishProject({ projectId: project.id, ...request });
      if (result.kind === 'published') {
        onPublished({ remoteUrl: result.remoteUrl });
        return;
      }
      if (result.kind === 'changed') {
        setAgreed({ listId: null, commit: null });
        setWasCommitted(result.wasCommitted);
        keepRepository({ remoteUrl: result.remoteUrl });
        plan.show({ plan: result.plan });
        return;
      }
      setAgreed({ listId: request.plan.listId, commit: result.commit ?? null });
      await settle({ failed: result });
    } finally {
      setIsBusy(false);
    }
  };

  const remote = remoteOf();
  const shown = plan.plan;
  const hasChanged = shown !== null && hasListChanged({ agreed, plan: shown });
  const choice = shown === null ? null : offeredChoiceOf({ plan: shown, included, leftOut });
  const hasChoice = choice !== null && choice.include.length + choice.leaveOut.length > 0;
  const commit = hasChanged || (hasChoice && from === undefined) ? null : (agreed?.commit ?? null);
  const hasAuthor = shown !== null && canUseAuthor({ plan: shown, fields });
  const isReady =
    remote !== null &&
    shown !== null &&
    choice !== null &&
    !plan.isLoading &&
    files !== null &&
    files.count > 0 &&
    (isOnline || looked.unseenCount === 0) &&
    hasAuthor;
  const start = isReady
    ? () =>
        void run({
          request: {
            remote,
            plan: shown,
            ...choice,
            lookedAt: looked.lookedAt,
            ...(shown.author.isFallback && {
              author: { name: fields.authorName.trim(), email: fields.authorEmail.trim() },
            }),
            ...(commit !== null && { commit }),
            ...(from !== undefined && { from }),
          },
        })
    : null;

  const hasKey = looked.secrets.some((secret) => heldKeyOf({ secret }) !== null);
  const canName =
    start === null && !isBusy && !plan.isLoading && !hasKey && files !== null && files.count > 0;
  const gap =
    canName && githubStatus !== null
      ? publishGapOf({
          target:
            where === 'address'
              ? { kind: 'address', hasAddress: fields.address.trim() !== '' }
              : {
                  kind: 'github',
                  isSignedIn,
                  hasName: fields.repoName.trim() !== '',
                  isNameValid: nameCheck.kind === 'ok',
                  visibility: fields.visibility,
                },
          unseenCount: isOnline ? 0 : looked.unseenCount,
          hasAuthor,
        })
      : null;

  const changeSeen = wasCommitted ? 'after-commit' : 'before';
  const changed = hasChanged ? changeSeen : null;

  return {
    where,
    pickWhere: ({ where: next }) => {
      setFailure(null);
      setHasCreated(false);
      setPicked(next);
    },
    fields,
    patch: ({ patch }) => {
      setFailure(null);
      if (patch.address !== undefined) {
        setHasCreated(false);
      }
      setFields((current) => ({ ...current, ...patch }));
    },
    nameProblem: nameCheck.kind === 'invalid' ? nameCheck.reason : null,
    plan,
    files,
    included,
    leftOut,
    toggle: ({ key }) => {
      const entry = shown?.entries.find((candidate) => candidate.key === key);
      const setKeys = entry?.isLeftOut === true ? setIncluded : setLeftOut;
      setKeys((current) =>
        current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
      );
    },
    looked,
    failure,
    changed,
    isBusy,
    isOnline,
    hasCreated,
    gap,
    publish: failure === null || hasChanged ? start : null,
    retry: hasChanged ? null : start,
  };
};
