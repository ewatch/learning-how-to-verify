import { simulationCopy } from '../../data/simulation-copy';
import { h, type Lang } from './kit';

export function stepper(lang: Lang, title: string, count: number, draw: (index: number) => Node, index = 0) {
  const t = simulationCopy[lang];
  const body = h('div', { 'aria-live': 'polite' });
  const position = h('span', { class: 'small' });
  const button = (label: string, delta: number) => h('button', { type: 'button', class: 'btn ghost sm', onclick: () => { index += delta; render(); } }, label);
  const back = button(t.back, -1), next = button(t.next, 1);
  function render() {
    back.disabled = index === 0;
    next.disabled = index === count - 1;
    position.textContent = `${t.step} ${index + 1} / ${count}`;
    body.replaceChildren(draw(index));
  }
  render();
  return h('div', { class: 'sim-card sim-trace' }, title && h('strong', {}, title), body,
    count > 1 && h('div', { class: 'sim-row' }, back, position, next));
}
