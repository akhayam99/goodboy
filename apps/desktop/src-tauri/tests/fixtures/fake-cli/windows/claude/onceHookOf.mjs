export const onceHookOf = ({ args }) => {
  const index = args.indexOf('--settings');
  if (index === -1) {
    return null;
  }
  const { hooks } = JSON.parse(args[index + 1]);
  const [first] = (hooks?.PreToolUse ?? [])
    .filter(({ matcher }) => matcher.split('|').includes('Bash'))
    .flatMap((group) => group.hooks);
  return first ?? null;
};
