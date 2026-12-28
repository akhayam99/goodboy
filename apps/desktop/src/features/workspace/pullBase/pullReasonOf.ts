type Params = {
  readonly reason: string;
};

export type PullReason = {
  readonly text: string;
  readonly gitWords: string | null;
  readonly isPassing: boolean;
  readonly isUnreached: boolean;
};

const SIGN_IN =
  /authentication failed|could not read (?:username|password)|permission denied \(|terminal prompts disabled|invalid username|returned error: 40[13]/i;

const UNREACHABLE =
  /unable to access|could not resolve|could not read from remote|timed out|network is (?:down|unreachable)/i;

const LOCKED = /\.lock': File exists|another git process/i;

const GIT_FAILED = 'git failed: ';

const APP_WORDS =
  /^(?:no base branch is set|there is no local branch|this checkout isn't on a branch|finish the )/;

export const pullReasonOf = ({ reason }: Params): PullReason => {
  if (SIGN_IN.test(reason)) {
    return {
      text: "Git couldn't sign in to origin. Check your account or SSH key, then pull again.",
      gitWords: null,
      isPassing: true,
      isUnreached: true,
    };
  }
  if (UNREACHABLE.test(reason)) {
    return {
      text: "Couldn't reach origin. Check your connection, then pull again.",
      gitWords: null,
      isPassing: true,
      isUnreached: true,
    };
  }
  if (LOCKED.test(reason)) {
    return {
      text: 'Something else is using git in this folder. Pull again in a moment.',
      gitWords: null,
      isPassing: true,
      isUnreached: false,
    };
  }
  const gitWords = reason.startsWith(GIT_FAILED) ? reason.slice(GIT_FAILED.length).trim() : '';
  if (gitWords === '' || APP_WORDS.test(gitWords)) {
    return { text: reason, gitWords: null, isPassing: false, isUnreached: false };
  }
  return {
    text: 'Git stopped this pull. Check the folder in the terminal, then pull again.',
    gitWords,
    isPassing: false,
    isUnreached: false,
  };
};
