// The reader can scroll underneath the floating controls. Fade a covered
// action only when most of it is under the header. No scroll-time layout reads.
export function observeReaderActions(row: HTMLDivElement | null) {
  if (!row || typeof IntersectionObserver === 'undefined') return;
  const actions = row.querySelectorAll('button[data-glass-host], :scope > [data-theme]');
  let observer: IntersectionObserver | undefined;
  const update = () => {
    observer?.disconnect();
    const header = document.querySelector<HTMLElement>('[data-glass-scope="mobile-header"]');
    if (!header) return;
    observer = new IntersectionObserver(entries => {
      for (const { target, intersectionRatio, boundingClientRect, rootBounds } of entries) {
        const covered = rootBounds && boundingClientRect.top < rootBounds.top && intersectionRatio < 0.45;
        target.toggleAttribute('data-covered-action', !!covered);
      }
    }, { rootMargin: `-${header.offsetHeight}px 0px 0px`, threshold: [0, 0.45] });
    for (const action of actions) observer.observe(action);
  };
  update();
  window.addEventListener('resize', update);
  return () => {
    window.removeEventListener('resize', update);
    observer?.disconnect();
  };
}
