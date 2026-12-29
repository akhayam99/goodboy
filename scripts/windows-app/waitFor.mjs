const POLL_MS = 200;

export const waitFor = async ({ step, find, timeoutMs }) => {
  const deadline = Date.now() + timeoutMs;
  let reason = '';
  while (Date.now() < deadline) {
    try {
      const found = await find();
      if (found !== null && found !== undefined && found !== false) {
        return found;
      }
    } catch (error) {
      reason = `: ${error.message}`;
    }
    await new Promise((done) => setTimeout(done, POLL_MS));
  }
  throw new Error(`${step}: nothing after ${timeoutMs} ms${reason}`);
};
