export const pastedText = async (): Promise<string> => {
  try {
    return (await navigator.clipboard.readText()).trim();
  } catch {
    return '';
  }
};
