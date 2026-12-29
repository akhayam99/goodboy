export const askInNewSession = async ({ hands, text }) => {
  await hands.press({ name: /^New session/ });
  await hands.write({ name: /^Your task$/, text });
  await hands.press({ name: /^Start$/ });
};
