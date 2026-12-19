import { icon } from './icons';
import { el } from '../utils/dom';

/** Tombol kembali ke Beranda untuk halaman yang tidak memakai appLayout. */
export function backHomeLink(className = 'play-back'): HTMLAnchorElement {
  return el(
    'a',
    {
      class: className,
      attrs: { href: '/app', 'aria-label': 'Kembali ke Beranda', title: 'Kembali ke Beranda' },
    },
    [icon('arrow-left', 22)],
  );
}

/** Layar memuat dengan tombol kembali di kiri atas. */
export function playLoadingView(message: string): HTMLElement {
  return el('div', { class: 'play-loading' }, [
    el('div', { class: 'play-loading__top' }, [backHomeLink()]),
    el('div', { class: 'play-loading__body' }, [
      el('span', { class: 'spinner' }),
      el('p', { text: message }),
    ]),
  ]);
}
