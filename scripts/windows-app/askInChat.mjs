export const askInChat = async ({ hands, text }) => {
  await hands.write({ name: /^Message to the agent$/, text });
  await hands.press({ name: /^Send$/ });
};
