import { art } from './designArt';
import type { HintReveal } from '../types/rewards';
import { el } from '../utils/dom';

export function createHintReveal(reveal: HintReveal): HTMLElement {
  const content = el('div', { class: 'hint-reveal__content' });

  if (reveal.pairs.length > 0) {
    content.append(
      el(
        'ul',
        { class: 'hint-reveal__pairs' },
        reveal.pairs.map((pair) =>
          el('li', {}, [
            el('span', { class: 'hint-reveal__left', text: pair.left }),
            el('span', { class: 'hint-reveal__arrow', text: '→' }),
            el('strong', { class: 'hint-reveal__right', text: pair.right }),
          ]),
        ),
      ),
    );
  } else if (reveal.answerText) {
    content.append(
      el('p', { class: 'hint-reveal__answer' }, [
        el('span', { text: 'Jawaban benar: ' }),
        el('strong', { text: reveal.answerText }),
      ]),
    );
  } else {
    content.append(
      el('p', { class: 'hint-reveal__answer', text: 'Pilihan yang benar sudah disorot.' }),
    );
  }

  return el(
    'div',
    {
      class: 'hint-reveal',
      attrs: { role: 'status', 'aria-live': 'polite' },
    },
    [
      el('div', { class: 'hint-reveal__head' }, [
        el('span', { class: 'hint-reveal__icon', html: art.bulb ?? '' }),
        el('div', {}, [
          el('strong', { text: 'Lampu Petunjuk' }),
          el('span', {
            class: 'hint-reveal__note',
            text: 'Bantuan ini tidak memilih atau mengirim jawaban untukmu.',
          }),
        ]),
      ]),
      content,
    ],
  );
}

/** Highlights the official option in any minigame that exposes option ids. */
export function highlightHintOption(root: HTMLElement, reveal: HintReveal): void {
  if (!reveal.optionId) return;
  for (const option of root.querySelectorAll<HTMLElement>('[data-option-id]')) {
    if (option.dataset.optionId === reveal.optionId) {
      option.classList.add('play-option--hint');
    }
  }
}
