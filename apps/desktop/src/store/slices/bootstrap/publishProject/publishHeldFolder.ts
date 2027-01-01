import type { Project } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { readPublishPlan } from '../../../../shared/lib/folderPublish/readPublishPlan';
import { projectLinkRemote } from '../../../../shared/lib/repo';
import type { GetFn, SetFn } from '../../../slice-types';
import { commitForPublish } from './commitForPublish';
import { createOnGithub } from './createOnGithub';
import { finishPublish } from './finishPublish';
import type { PublishProgress } from './publishProgress';
import type { PublishProjectParams, PublishResult } from './publishTypes';
import { pushMain } from './pushMain';
import { takeLinkBack } from './takeLinkBack';

type Params = PublishProjectParams & {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly project: Project;
  readonly throwIfLost: () => void;
};

type StepParams = Params & {
  readonly progress: PublishProgress;
};

const linkTheAddress = async ({
  project,
  remote,
  progress,
  throwIfLost,
}: StepParams): Promise<void> => {
  throwIfLost();
  if (remote.kind === 'github') {
    progress.step = 'create';
    progress.remoteUrl = await createOnGithub({ remote });
  }
  progress.step = 'link';
  throwIfLost();
  const remoteUrl = remote.kind === 'github' ? progress.remoteUrl : remote.url.trim();
  progress.link = await projectLinkRemote({
    projectPath: project.rootPath,
    remoteUrl: remoteUrl ?? '',
  });
  progress.remoteUrl = progress.link.remoteUrl;
};

export const publishHeldFolder = async ({
  set,
  get,
  project,
  throwIfLost,
  ...request
}: Params): Promise<PublishResult> => {
  const { remote, from } = request;
  const held = { ...request, set, get, project, throwIfLost };
  const progress: PublishProgress = {
    step: 'read',
    remoteUrl: remote.kind === 'address' && from !== undefined ? remote.url : null,
    commit: from === undefined ? null : (request.commit ?? null),
    lookedAt: request.lookedAt,
    link: null,
    isUp: from === 'finish',
  };
  const takeBack = async (): Promise<void> => {
    const { link } = progress;
    progress.link = null;
    if (link?.added === true && !progress.isUp) {
      await takeLinkBack({ get, project, link });
    }
  };
  try {
    if (from === undefined) {
      const changed = await commitForPublish({ ...held, progress });
      if (changed !== null) {
        return { kind: 'changed', plan: changed, wasCommitted: false, remoteUrl: null };
      }
      await linkTheAddress({ ...held, progress });
    }
    if (from !== 'finish') {
      progress.step = 'push';
      throwIfLost();
      const pushed = await pushMain({ project, progress });
      if (pushed === 'changed') {
        await takeBack();
        const plan = await readPublishPlan({ path: project.rootPath });
        return { kind: 'changed', plan, wasCommitted: true, remoteUrl: progress.remoteUrl };
      }
    }
    progress.step = 'finish';
    throwIfLost();
    const remoteUrl = progress.remoteUrl ?? '';
    await finishPublish({ set, get, project, remoteUrl });
    return { kind: 'published', remoteUrl };
  } catch (error) {
    await takeBack();
    return {
      kind: 'failed',
      step: progress.step,
      message: formatError(error),
      remoteUrl: progress.remoteUrl,
      ...(progress.commit !== null && { commit: progress.commit, lookedAt: progress.lookedAt }),
    };
  }
};
