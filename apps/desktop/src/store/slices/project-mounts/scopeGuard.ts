import { queryCallOf } from '@goodboy/core/query-call';
import type { FolderPurpose, MountId, Project, SessionProjectMount } from '@goodboy/types';
import { starredProjectLines } from './starredProjectLines';
import { projectById } from '../projects/projectIndex';
import { parentFolderOf } from '../../../shared/utils/nativePath/parentFolderOf';

type ScopeGuardParams = {
  readonly workingDir: string;
  readonly projects: ReadonlyArray<Project>;
  readonly mounts: ReadonlyArray<SessionProjectMount>;
  readonly activeMountId?: MountId | null;
  readonly isBridgeServing: boolean;
  readonly isWindows: boolean;
  readonly isSessionDirScope: boolean;
  readonly firstLapProject?: Project | null;
  readonly inPlaceFolders?: ReadonlyArray<InPlaceFolder>;
  readonly canWrite: boolean;
  readonly isAutoChild?: boolean;
};

type InPlaceFolder = {
  readonly folder: Project;
  readonly purpose: FolderPurpose | null;
};

type ProjectLineParams = {
  readonly project: Project;
  readonly focus: string;
  readonly mounts: ReadonlyArray<SessionProjectMount>;
};

const mountSummary = ({ mount }: { readonly mount: SessionProjectMount }): string => {
  const branch = mount.branch === '' ? 'no branch' : `branch ${mount.branch}`;
  return `${mount.worktreePath} (${branch})`;
};

const projectLine = ({ project, focus, mounts }: ProjectLineParams): string => {
  const owned = mounts.filter((candidate) => candidate.projectId === project.id);
  const identity = `- ${project.name} (${project.kind}) root: ${project.rootPath}${focus}`;
  if (owned.length === 0) {
    return `${identity} | NOT materialized: read it freely, mount it only to write`;
  }
  const summaries = owned.map((mount) => mountSummary({ mount })).join(', ');
  return `${identity} | materialized at ${summaries}`;
};

const READING_LINES: ReadonlyArray<string> = [
  'You may read and search every project listed in this workspace to answer the current request. This permission is already granted and needs no mount, no activation and no confirmation.',
  'Your starting directory and your bound mount do not limit which listed projects you may inspect.',
  'Reading another listed project is ordinary workspace work. Name the source you used, and do not describe the read as a scope exception.',
  'Stay on the assigned task. Workspace membership does not authorize unrelated exploration or access to locations that are not listed.',
  'A project root and a session mount can hold different revisions. Use the one the question is about and say which one you used.',
];

type MaterializeLineParams = {
  readonly isBridgeServing: boolean;
  readonly isWindows: boolean;
};

const MOUNT_RULE_LINES: ReadonlyArray<string> = [
  'NEVER materialize a project to read it, to run its tests, or because it looks related to the goal. Reading needs no mount.',
  'Materialize ONLY a project whose files you must edit. A project name in the goal, plan, or prompt is not write intent or authorization.',
  'The active project, projects linked by external tasks, and existing mounts are authorized. Up to two other projects mount automatically per session; further projects wait for owner approval.',
];

const materializeLine = ({ isBridgeServing, isWindows }: MaterializeLineParams): string => {
  const marker =
    'To materialize the project you must write to, emit on its own line: <<materialize: <project name> | <why you need it>>> and the mount is ready from your next turn.';
  if (!isBridgeServing) {
    return `${marker} After emitting the marker, end your turn. The mount is ready on the next one.`;
  }
  return `${marker} For an immediate mount, run \`${queryCallOf({ isWindows })} project materialize <name> --reason "<why you need it>"\`; it prints the mount path and branch, or tells you the mount was deferred to the owner.`;
};

const NEW_BRANCH_RULE_LINE =
  '`mount fork` is the ONE way to make a new branch or worktree for this session. Name it `<type>/<kebab-desc>`, for example `--branch feat/sensitive-paths-prefilled-codes`: it cuts the worktree where worktrees are kept, attaches it to this session, puts the branch under the workspace prefix (`feat/sensitive-paths-prefilled-codes` becomes `<prefix>/feat-sensitive-paths-prefilled-codes`) and answers with the new mount id and path. Pass `--existing` to attach a branch that already exists as it is: it is never renamed. Work in the returned path.';

const NO_HAND_MADE_BRANCH_LINE =
  'NEVER run `git worktree add`, `git checkout -b`, `git switch -c`, `git branch <name>` or `git branch -m` to create, rename or move a branch or worktree for session work. Goodboy cannot see it, so it is not attached to the session, counted, diffed, pushed or cleaned up with it. A worktree you made by hand is attached only by `mount fork --existing`.';

const PLANNED_BRANCH_LINE =
  'A plan that needs a new branch or worktree names each one `<type>/<kebab-desc>`, for example `feat/sensitive-paths-prefilled-codes`, and leaves its creation to the step that writes, which makes it with `mount fork`. Goodboy puts the name under the workspace prefix. NEVER plan or run `git worktree add` or `git checkout -b` for session work.';

type MountCommandParams = {
  readonly isBridgeServing: boolean;
  readonly isWindows: boolean;
  readonly mounts: ReadonlyArray<SessionProjectMount>;
};

const mountCommandLines = ({
  isBridgeServing,
  isWindows,
  mounts,
}: MountCommandParams): ReadonlyArray<string> => {
  if (!isBridgeServing || mounts.length === 0) {
    return [];
  }
  const call = queryCallOf({ isWindows });
  return [
    `Each mount has an id: \`${call} mount list\` shows them, and \`mount inspect|fork|switch|attach|unmount|activate --mount <id> --reason "<why>" --request-id <unique>\` acts on one. Cutting a branch to start a second line of work with its own pull request is \`mount fork\`; moving this mount onto another branch is \`mount switch\`. Declare which one you mean, Goodboy never infers it from git.`,
    'Before you begin an independent pull request line, run `mount fork --mount <id> --branch <name>`. The fork starts from the configured origin base unless you pass `--base <branch>`, and it answers with a new mount id.',
    NEW_BRANCH_RULE_LINE,
    'A fork or an attach only takes effect on the next turn: this process keeps the directory and the write permissions it was started with. Work in the returned mount on that next turn, then cherry-pick what belongs there and resolve conflicts normally.',
    'To rename the branch of this mount, or to move it onto another branch, run `mount switch --mount <id> --branch <type>/<kebab-desc>` (add `--create` for a new name): Goodboy puts it under the workspace prefix and keeps the mount on it. NEVER run `git branch -m`, `git checkout` or `git switch` on a mounted worktree.',
    'Use `mount switch --mount <id> --branch <name>` only when you intend to replace THIS mount current branch. Pull requests stay linked to the mount, so earlier ones become history rather than moving with the branch.',
    `Push and open requests through the mount-scoped commands: \`${call} github push --mount <id>\` and \`${call} github pr-create --mount <id> --title "<title>"\`.`,
    `When one change ships as several ordered requests, group them: \`${call} series create --project <name> --name "<series>" --total <n> --request-id <unique>\`, then \`series set-member --series <id> --position <n> --mount <id> --request-id <unique>\` for each one, and \`series list\` to read them back. The order is yours to declare, Goodboy never reads it out of git, and members carry \`Part of\` instead of a closing reference.`,
    'NEVER use a raw `git checkout -b` as a way of declaring a fork. Goodboy reads an unexpected HEAD as a mismatch to resolve, never as intent, and refuses to guess whether you meant a switch or a fork.',
    NO_HAND_MADE_BRANCH_LINE,
  ];
};

const DEPENDENCY_LINE =
  'NEVER link or copy `node_modules`, `.next`, `dist` or other build output from another folder. When dependencies are missing, run the install command that matches the lockfile in this worktree without asking: `pnpm install` for pnpm-lock.yaml, `yarn install` for yarn.lock, `npm ci` for package-lock.json, `bun install` for bun.lockb. If typecheck needs the dist of a workspace library, run the repo build step for it too. Ask only when there is no lockfile and no setup command.';

const WRITE_BOUNDARY_LINES: ReadonlyArray<string> = [
  'ALL writes (Write/Edit/Bash file mutations) MUST resolve inside the session directory or a materialized project mount. NEVER write to a project root or any path outside them.',
  'If the request implies editing files outside the session directory and the materialized mounts, stop and ask for explicit confirmation before touching them.',
];

const READ_ONLY_ROLE_LINE =
  'Your role covers inspection and analysis across the listed workspace projects. It does not cover changing project files or requesting a writable mount.';

type GuardTag = 'worktree-scope' | 'session-directory-scope' | 'projects-scope' | 'first-lap-scope';

type TagParams = {
  readonly mounts: ReadonlyArray<SessionProjectMount>;
  readonly isSessionDirScope: boolean;
};

const guardTag = ({ mounts, isSessionDirScope }: TagParams): GuardTag => {
  if (mounts.length !== 1) {
    return 'projects-scope';
  }
  return isSessionDirScope ? 'session-directory-scope' : 'worktree-scope';
};

const availabilityOf = ({ mount }: { readonly mount: SessionProjectMount }): string => {
  if (mount.isAttached === false) {
    return 'detached';
  }
  const diskState = mount.diskState ?? 'present';
  if (diskState === 'missing' || diskState === 'removed') {
    return `attached, directory ${diskState}`;
  }
  return 'attached';
};

const mountInventoryLine = ({
  mount,
  projects,
}: {
  readonly mount: SessionProjectMount;
  readonly projects: ReadonlyArray<Project>;
}): string => {
  const project = projectById(projects, mount.projectId);
  const identity = mount.mountId === undefined ? '' : ` [mount ${mount.mountId}]`;
  const branch = mount.branch === '' ? 'no branch' : `branch ${mount.branch}`;
  return `- ${mount.mountName}${identity} project ${project?.name ?? mount.projectId} ${branch} at ${mount.worktreePath} (${availabilityOf({ mount })})`;
};

type WorkspaceParams = {
  readonly projects: ReadonlyArray<Project>;
  readonly mounts: ReadonlyArray<SessionProjectMount>;
};

const workspaceLines = ({ projects, mounts }: WorkspaceParams): ReadonlyArray<string> => {
  if (projects.length === 0) {
    return [];
  }
  return [
    'This session belongs to a workspace with these projects:',
    ...starredProjectLines({
      projects,
      line: ({ project, focus }) => projectLine({ project, focus, mounts }),
    }),
    ...READING_LINES,
  ];
};

type ExecutionLineParams = {
  readonly workingDir: string;
  readonly activeMountId: MountId | null;
};

const executionLine = ({ workingDir, activeMountId }: ExecutionLineParams): string => {
  const bound = activeMountId === null ? '' : ` and is bound to mount ${activeMountId}`;
  return `This process starts in ${workingDir}${bound}. That fixes where it runs for this turn. Activating another mount changes where a later turn starts.`;
};

type ExecutionParams = {
  readonly tag: GuardTag;
  readonly workingDir: string;
  readonly mounts: ReadonlyArray<SessionProjectMount>;
  readonly projects: ReadonlyArray<Project>;
  readonly activeMountId: MountId | null;
};

const executionLines = ({
  tag,
  workingDir,
  mounts,
  projects,
  activeMountId,
}: ExecutionParams): ReadonlyArray<string> => {
  const bound = executionLine({ workingDir, activeMountId });
  if (tag === 'worktree-scope') {
    return [
      `You are operating inside an isolated git worktree at: ${workingDir}`,
      bound,
      DEPENDENCY_LINE,
    ];
  }
  if (tag === 'session-directory-scope') {
    return [`You are operating inside this session directory: ${workingDir}`, bound];
  }
  if (mounts.length === 0) {
    return [
      `You are operating from an ephemeral scratch directory at: ${workingDir}`,
      'This session has no materialized project mounts yet. Nothing you put in the scratch directory is kept.',
      bound,
    ];
  }
  return [
    `You are operating inside the active project mount at: ${workingDir}`,
    bound,
    DEPENDENCY_LINE,
    `This session has ${mounts.length} materialized project mounts:`,
    ...mounts.map((mount) => mountInventoryLine({ mount, projects })),
    'Two mounts of the same project are worktrees of one repository and share its history and its remotes, they are not separate clones. Run every git command inside the mount you mean.',
  ];
};

const FIRST_LAP_WRITE_LINES: ReadonlyArray<string> = [
  'This session works directly in the project folder, on the main branch. No worktree was cut and none is available until the project is published.',
  'ALL writes MUST resolve inside the project folder. Do not materialize projects and do not create branches or worktrees.',
  'Nothing is committed or pushed for you. Do not run git commit, git push or any command that changes git history unless the user asks for it in this session.',
];

type FirstLapGuardParams = {
  readonly firstLapProject: Project;
  readonly workingDir: string;
  readonly canWrite: boolean;
};

const firstLapGuard = ({ firstLapProject, workingDir, canWrite }: FirstLapGuardParams): string =>
  [
    '[first-lap-scope]',
    `You are working in the project folder of ${firstLapProject.name} at: ${workingDir}`,
    ...(canWrite ? FIRST_LAP_WRITE_LINES : [READ_ONLY_ROLE_LINE]),
    '[/first-lap-scope]',
  ].join('\n');

const FOLDER_WRITE_LINES: ReadonlyArray<string> = [
  "You work directly in the folder itself. There is no session copy, no branch and no worktree: every file you change is the user's own file.",
  'ALL writes MUST resolve inside the folders this session works in. That covers Write and Edit and every shell command that creates, changes, moves, renames or deletes a file (cp, mv, rm, mkdir, touch, sed -i, tee, a redirect such as > or >>, an archive you unpack, a script you run). NEVER write outside it: not a parent folder, not a sibling folder, not your home folder, and not a temporary folder you then copy from.',
  'NEVER follow a symbolic link that leads outside the folder to write through it, and never create one that does.',
  'Do not run git init or git clone, and do not create a .git folder. When the folder already has git, do not commit, switch or reset unless the user asks for it in this session.',
  'Do not materialize this folder and do not create branches or worktrees for it: the session already writes in it.',
  'Goodboy saves a version of the files before your turn and saves what changed after it, so the user can review and restore your changes.',
];

const FOLDER_CHILD_APP_LINE =
  'Create a new app in the folder itself, not in a subfolder, and without git: pass the option that skips git when the tool that creates it has one.';

const FOLDER_CHILD_LEAD_LINE =
  'You never publish, push or open a request: the user does that from Goodboy.';

type FolderChildParams = {
  readonly folders: ReadonlyArray<InPlaceFolder>;
  readonly mounts: ReadonlyArray<SessionProjectMount>;
  readonly workingDir: string;
  readonly canWrite: boolean;
};

const folderChildLines = ({
  folders,
  mounts,
  workingDir,
  canWrite,
}: FolderChildParams): ReadonlyArray<string> => {
  const others = [
    ...folders.map((entry) => entry.folder.rootPath),
    ...mounts.map((mount) => mount.worktreePath),
  ].filter((path) => path !== workingDir);
  return [
    canWrite
      ? `Yours, you write here and only here: ${workingDir}.`
      : `Yours: nothing to write. You start in ${workingDir} and change no file.`,
    ...(others.length === 0 ? [] : [`Read only, you read and never change: ${others.join(', ')}.`]),
    ...(canWrite ? [FOLDER_CHILD_APP_LINE, FOLDER_CHILD_LEAD_LINE] : []),
  ];
};

const DOCUMENT_READ_ONLY_KINDS = 'Word, PDF, Pages, Keynote, Numbers, Excel and PowerPoint';

type DocumentsLineParams = {
  readonly folder: Project;
};

const documentsLine = ({ folder }: DocumentsLineParams): string =>
  `${folder.name} holds documents. Edit Markdown and plain text files there. ${DOCUMENT_READ_ONLY_KINDS} files are read only: read them, and never write, convert over, rename or delete them.`;

const FOLDER_READ_ONLY_LINE =
  'Another session may be writing in this folder right now. Read it and answer, and do not change, create or delete any file in it.';

const PURPOSE_LABEL = {
  code: 'code project',
  documents: 'documents',
} satisfies Record<FolderPurpose, string>;

type FolderLineParams = {
  readonly entry: InPlaceFolder;
};

const folderLine = ({ entry }: FolderLineParams): string => {
  const face = entry.purpose === null ? '' : `, ${PURPOSE_LABEL[entry.purpose]}`;
  return `- ${entry.folder.name} (folder${face}) at ${entry.folder.rootPath}`;
};

type FolderProjectLineParams = {
  readonly project: Project;
  readonly focus: string;
  readonly mounts: ReadonlyArray<SessionProjectMount>;
  readonly folders: ReadonlyArray<InPlaceFolder>;
  readonly ownPath: string | null;
};

const folderScopeProjectLine = ({
  project,
  focus,
  mounts,
  folders,
  ownPath,
}: FolderProjectLineParams): string => {
  if (folders.some((entry) => entry.folder.id === project.id)) {
    if (ownPath !== null && ownPath !== project.rootPath) {
      return `- ${project.name} (folder) root: ${project.rootPath}${focus} | read only for you`;
    }
    return `- ${project.name} (folder) root: ${project.rootPath}${focus} | works in place: this session reads and writes it directly`;
  }
  return projectLine({ project, focus, mounts });
};

type FolderGuardParams = {
  readonly folders: ReadonlyArray<InPlaceFolder>;
  readonly projects: ReadonlyArray<Project>;
  readonly mounts: ReadonlyArray<SessionProjectMount>;
  readonly workingDir: string;
  readonly isBridgeServing: boolean;
  readonly isWindows: boolean;
  readonly canWrite: boolean;
  readonly isAutoChild: boolean;
};

const folderGuard = ({
  folders,
  projects,
  mounts,
  workingDir,
  isBridgeServing,
  isWindows,
  canWrite,
  isAutoChild,
}: FolderGuardParams): string => {
  const hasMountRules = !isAutoChild && projects.some((project) => project.kind === 'repo');
  const ownPath = isAutoChild ? workingDir : null;
  const writeLines = [
    ...FOLDER_WRITE_LINES,
    ...folders.flatMap((entry) =>
      entry.purpose === 'documents' ? [documentsLine({ folder: entry.folder })] : [],
    ),
    ...(hasMountRules
      ? [...MOUNT_RULE_LINES, materializeLine({ isBridgeServing, isWindows })]
      : []),
  ];
  return [
    '[folder-scope]',
    'This session belongs to a workspace with these projects:',
    ...starredProjectLines({
      projects,
      line: ({ project, focus }) =>
        folderScopeProjectLine({ project, focus, mounts, folders, ownPath }),
    }),
    ...READING_LINES,
    `You are working in place, starting in: ${workingDir}`,
    folders.length === 1
      ? 'This session works in this folder:'
      : 'This session works in place in these folders:',
    ...folders.map((entry) => folderLine({ entry })),
    ...(isAutoChild ? folderChildLines({ folders, mounts, workingDir, canWrite }) : []),
    ...(canWrite ? writeLines : [READ_ONLY_ROLE_LINE, FOLDER_READ_ONLY_LINE]),
    '[/folder-scope]',
  ].join('\n');
};

type ChildScopeParams = {
  readonly workingDir: string;
  readonly mounts: ReadonlyArray<SessionProjectMount>;
  readonly canWrite: boolean;
};

const GENERATED_OUTPUT = 'node_modules, dist, build, target, .next';

const childScopeLines = ({
  workingDir,
  mounts,
  canWrite,
}: ChildScopeParams): ReadonlyArray<string> => {
  const others = mounts.flatMap((mount) =>
    mount.worktreePath === workingDir ? [] : [mount.worktreePath],
  );
  const parent = parentFolderOf({ path: workingDir });
  const siblings = parent === null ? 'any other worktree' : `any other worktree under ${parent}`;
  return [
    canWrite
      ? `Yours, you write here: ${workingDir}.`
      : `Yours: nothing to write. You start in ${workingDir} and change no file.`,
    `Read only, you read and never change: ${others.length === 0 ? 'no other mount' : others.join(', ')}, and the base checkout of each project.`,
    `Never touch: ${siblings} (another session works there), the git directory by hand (it changes only through git commands), and generated output (${GENERATED_OUTPUT}).`,
    'Run git for a mount as `git -C <that mount root> <verb>`. A git command on any other path is refused. You never push, fork or switch: the Lead and the app do that.',
  ];
};

export const buildScopeGuard = ({
  workingDir,
  projects,
  mounts,
  activeMountId = null,
  isBridgeServing,
  isWindows,
  isSessionDirScope,
  firstLapProject = null,
  inPlaceFolders = [],
  canWrite,
  isAutoChild = false,
}: ScopeGuardParams): string => {
  if (firstLapProject !== null) {
    return firstLapGuard({ firstLapProject, workingDir, canWrite });
  }
  if (inPlaceFolders.length > 0) {
    return folderGuard({
      folders: inPlaceFolders,
      projects,
      mounts,
      workingDir,
      isBridgeServing,
      isWindows,
      canWrite,
      isAutoChild,
    });
  }
  const tag = guardTag({ mounts, isSessionDirScope });
  const boundaryLines = canWrite
    ? [
        ...WRITE_BOUNDARY_LINES,
        ...MOUNT_RULE_LINES,
        materializeLine({ isBridgeServing, isWindows }),
      ]
    : [
        READ_ONLY_ROLE_LINE,
        ...(isBridgeServing && mounts.length > 0 && !isAutoChild ? [PLANNED_BRANCH_LINE] : []),
      ];
  const mountCommands =
    canWrite && !isAutoChild ? mountCommandLines({ isBridgeServing, isWindows, mounts }) : [];
  const childLines = isAutoChild ? childScopeLines({ workingDir, mounts, canWrite }) : [];
  return [
    `[${tag}]`,
    ...workspaceLines({ projects, mounts }),
    ...executionLines({ tag, workingDir, mounts, projects, activeMountId }),
    ...boundaryLines,
    ...mountCommands,
    ...childLines,
    `[/${tag}]`,
  ].join('\n');
};
