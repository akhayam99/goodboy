import { useEffect, useMemo, useState } from 'react';
import { validateGithubRepoName, type GithubRepoVisibility } from '@goodboy/core/github';
import type { FirstCommitPlan, Project } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type {
  PublishFailure,
  PublishProjectParams,
  PublishRemote,
} from '../../../../store/slices/bootstrap/publishProject/publishTypes';
import { offeredChoiceOf } from '../offeredChoiceOf';
import { publishFilesOf, type PublishFiles } from '../publishFilesOf';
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
  readonly failure: PublishFailure | null;
  readonly hasChanged: boolean;
  readonly isBusy: boolean;
  readonly isOnline: boolean;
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

type SettleParams = {
  readonly failed: PublishFailure;
};

type RunParams = {
  readonly request: Omit<PublishProjectParams, 'projectId'>;
};

const EMAIL = /^[^\s@<>]+@[^\s@<>]+$/;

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
  const [hasChanged, setHasChanged] = useState(false);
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

  const settle = async ({ failed }: SettleParams): Promise<void> => {
    setFailure(failed);
    if (failed.remoteUrl !== null && where === 'github') {
      const address = failed.remoteUrl;
      setFields((current) => ({ ...current, address }));
      setPicked('address');
    }
    if (failed.step !== 'head' && failed.step !== 'finish') {
      await plan.reload();
    }
  };

  const run = async ({ request }: RunParams): Promise<void> => {
    setIsBusy(true);
    setFailure(null);
    setHasChanged(false);
    try {
      const result = await publishProject({ projectId: project.id, ...request });
      if (result.kind === 'published') {
        onPublished({ remoteUrl: result.remoteUrl });
        return;
      }
      if (result.kind === 'changed') {
        plan.show({ plan: result.plan });
        setHasChanged(true);
        return;
      }
      await settle({ failed: result });
    } finally {
      setIsBusy(false);
    }
  };

  const remote = remoteOf();
  const shown = plan.plan;
  const isReady =
    remote !== null &&
    shown !== null &&
    !plan.isLoading &&
    files !== null &&
    files.count > 0 &&
    shown.secretsInHistory.length === 0 &&
    canUseAuthor({ plan: shown, fields });
  const start = isReady
    ? () =>
        void run({
          request: {
            remote,
            plan: shown,
            ...offeredChoiceOf({ plan: shown, included, leftOut }),
            ...(shown.author.isFallback && {
              author: { name: fields.authorName.trim(), email: fields.authorEmail.trim() },
            }),
            ...(from !== undefined && { from }),
          },
        })
    : null;

  return {
    where,
    pickWhere: ({ where: next }) => {
      setFailure(null);
      setPicked(next);
    },
    fields,
    patch: ({ patch }) => {
      setFailure(null);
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
    failure,
    hasChanged,
    isBusy,
    isOnline,
    publish: failure === null ? start : null,
    retry: start,
  };
};
