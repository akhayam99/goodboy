export const dockSuppressNextClick = (): void => {
  const controller = new AbortController();
  window.addEventListener(
    'click',
    (event) => {
      event.stopPropagation();
      event.preventDefault();
    },
    { capture: true, once: true, signal: controller.signal },
  );
  setTimeout(() => controller.abort(), 0);
};
