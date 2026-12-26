export type RunFolder = Readonly<{
  path: string;
  name: string;
}>;

type Params = {
  readonly text: string;
  readonly folder: RunFolder;
};

type Labelled = Readonly<{
  text: string;
  hasLabel: boolean;
  isExact: boolean;
}>;

type LabelParams = {
  readonly name: string;
};

type RestParams = {
  readonly text: string;
  readonly from: number;
  readonly before: string;
};

const PLAIN_NAME = /^[\p{L}\p{N}_. -]{1,60}$/u;

const GOES_ON_BEFORE = /[\p{L}\p{N}_.~:/}$-]/u;

const ENDS_THE_NAME = /[\s/"'`;&|()<>]/;

const LEAVES_THE_FOLDER = /[$`\\{]|\.\./;

const STEP_UP = /(?:^|[\s/"'=])\.\.(?:$|[\s/"';&|)])/;

const RUNS_ON_ANOTHER_MACHINE =
  /(?:^|[\s;&|(/"'])(?:ssh|docker|podman|kubectl|chroot|nsenter|adb)(?=$|[\s"'])/;

export const folderLabelOf = ({ name }: LabelParams): string =>
  `[${PLAIN_NAME.test(name) ? name : 'run folder'}]`;

const restOf = ({ text, from, before }: RestParams): string => {
  const end = before === '"' || before === "'" ? text.indexOf(before, from) : -1;
  return end === -1
    ? (/^[^\s;&|()<>"']*/.exec(text.slice(from))?.[0] ?? '')
    : text.slice(from, end);
};

export const folderLabelled = ({ text, folder }: Params): Labelled => {
  const label = folderLabelOf({ name: folder.name });
  const root = folder.path.replace(/\/+$/, '');
  if (text.includes(label) || !root.startsWith('/')) {
    return { text, hasLabel: false, isExact: false };
  }
  let sent = '';
  let from = 0;
  let isInside = true;
  for (let at = text.indexOf(root); at !== -1; at = text.indexOf(root, from)) {
    const before = text.charAt(at - 1);
    const end = at + root.length;
    const after = text.charAt(end);
    const isTheFolder = !GOES_ON_BEFORE.test(before) && (after === '' || ENDS_THE_NAME.test(after));
    sent += text.slice(from, at) + (isTheFolder ? label : root);
    isInside &&= isTheFolder && !LEAVES_THE_FOLDER.test(restOf({ text, from: end, before }));
    from = end;
  }
  if (from === 0) {
    return { text, hasLabel: false, isExact: true };
  }
  return {
    text: sent + text.slice(from),
    hasLabel: true,
    isExact: isInside && !STEP_UP.test(text) && !RUNS_ON_ANOTHER_MACHINE.test(text),
  };
};
