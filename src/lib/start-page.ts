import { PROGRESS_KEY, parseTour, serializeTour, emptyTour, enterStep, firstNotDone, stepStatuses, fill, type TourState } from './start-progress';

/**
 * Tour progress on the "Getting Started" pages. The entry page has only the begin/resume block,
 * the tour page also has the list of steps. Step ids and URLs come from data attributes on the root.
 */
export function initTourProgress(root: HTMLElement): void {
  const ids = root.dataset.ids!.split(' ');
  const urls = root.dataset.urls!.split(' ');
  const items = [...root.querySelectorAll<HTMLLIElement>('.path > li')];
  const states = JSON.parse(root.dataset.states!) as Record<string, string>;
  const begin = root.querySelector<HTMLAnchorElement>('[data-tour-begin]')!;
  const beginText = begin.textContent;
  const status = root.querySelector<HTMLElement>('[data-tour-status]')!;
  const finished = root.querySelector<HTMLElement>('[data-tour-finished]')!;
  const read = (): TourState => { try { return parseTour(localStorage.getItem(PROGRESS_KEY), ids); } catch { return emptyTour(); } };
  const write = (s: TourState) => { try { localStorage.setItem(PROGRESS_KEY, serializeTour(s, ids)); } catch { /* storage unavailable */ } };
  const render = () => {
    const state = read();
    const statuses = stepStatuses(state, ids);
    const next = firstNotDone(state, ids);
    const started = state.opened.size > 0;
    items.forEach((li, i) => {
      li.dataset.state = started ? statuses[i] : 'open';
      const label = li.querySelector<HTMLElement>('[data-step-state]')!;
      const text = started ? states[statuses[i]] : undefined;
      label.hidden = !text;
      label.textContent = text ? ` (${text})` : '';
    });
    const target = next === -1 ? 0 : next;
    begin.href = urls[target];
    begin.dataset.step = ids[target];
    begin.textContent = !started ? beginText : `${next === -1 ? root.dataset.review : fill(root.dataset.resume!, { n: target + 1 })} →`;
    status.hidden = !started;
    finished.hidden = next !== -1;
    root.querySelector('[data-tour-count]')!.textContent = fill(root.dataset.progress!, { n: state.done.size, opened: state.opened.size, total: ids.length });
  };
  // Entering a step from this page turns the tour on: the bar at the bottom then guides through each step page.
  const enter = (event: Event) => {
    const id = (event.target as Element).closest<HTMLElement>('a[data-step]')?.dataset.step;
    if (id) write(enterStep(read(), id));
  };
  root.addEventListener('click', enter);
  root.addEventListener('auxclick', enter);
  root.querySelector('[data-tour-reset]')!.addEventListener('click', () => {
    try { localStorage.removeItem(PROGRESS_KEY); } catch { /* storage unavailable */ }
    render();
    begin.focus();
  });
  // Back/forward cache and other tabs: show the current state when the page is shown again.
  addEventListener('pageshow', render);
  addEventListener('storage', (e) => { if (e.key === PROGRESS_KEY || e.key === null) render(); });
  render();
}
