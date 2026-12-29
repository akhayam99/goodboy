export const askInNewSession = async ({ hands, text }) => {
  await hands.press({ name: /^New session/ });
  await hands.write({ name: /^Goal$/, text });
  await hands.press({ name: /^Start$/ });
};
