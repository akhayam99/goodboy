const LINE_PX = 140;

export const startTocSpy = () => {
  const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-toc] a')];
  const headings = links.flatMap((link) => {
    const heading = document.getElementById(decodeURIComponent(link.hash.slice(1)));
    return heading === null ? [] : [{ link, heading }];
  });
  if (headings.length === 0) {
    return;
  }
  let isQueued = false;
  const update = () => {
    isQueued = false;
    const passed = headings.filter(({ heading }) => heading.getBoundingClientRect().top < LINE_PX);
    const current = passed.at(-1) ?? headings[0];
    headings.forEach(({ link }) => {
      if (link === current?.link) {
        link.setAttribute('aria-current', 'true');
        return;
      }
      link.removeAttribute('aria-current');
    });
  };
  const queue = () => {
    if (isQueued) {
      return;
    }
    isQueued = true;
    window.requestAnimationFrame(update);
  };
  update();
  window.addEventListener('scroll', queue, { passive: true });
};
