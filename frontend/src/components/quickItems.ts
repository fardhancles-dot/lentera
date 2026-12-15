import { art, icon } from './designArt';
import { showToast } from './toast';
import { rewardsService } from '../services/rewards.service';
import { rewardsStore } from '../stores/rewards.store';
import type {
  HeartShieldStatus,
  HintContext,
  HintReveal,
  InventoryItem,
  QuickItem,
  QuickItems,
} from '../types/rewards';
import { el, formatNumber } from '../utils/dom';

export interface QuickItemsOptions {
  getContext: () => HintContext | null;
  getQuestionId: () => string | null;
  onReveal: (reveal: HintReveal) => void;
  /** Only lessons with Hearts expose an attempt id here. */
  getShieldAttempt?: () => string | null;
}

export interface QuickItemsHandle {
  element: HTMLElement;
  refresh: () => Promise<void>;
  destroy: () => void;
}

function itemArt(item: { icon: string; imageUrl?: string | null }): HTMLElement {
  if (item.imageUrl) {
    const image = el('img', { attrs: { src: item.imageUrl, alt: '', loading: 'lazy' } });
    return el('span', { class: 'quick-item__art' }, [image]);
  }
  return el('span', {
    class: 'quick-item__art',
    html: art[item.icon] ?? art.bag ?? '',
  });
}

function slotLabel(item: QuickItem | null): string {
  if (!item) return 'Slot kosong';
  return `${item.name}, sisa ${item.quantity}. Klik untuk memakai.`;
}

export function createQuickItems(options: QuickItemsOptions): QuickItemsHandle {
  let state: QuickItems = {
    slots: [1, 2, 3, 4].map((slot) => ({ slot, item: null })),
  };
  let busy = false;
  let destroyed = false;
  let revealForQuestion: string | null = null;
  let lastReveal: HintReveal | null = null;
  let shield: HeartShieldStatus | null = null;

  const list = el('div', { class: 'quick-items__slots' });
  const panel = el('aside', {
    class: 'quick-items',
    attrs: { 'aria-label': 'Item bantuan' },
  });
  const bag = el('button', {
    class: 'quick-bag',
    attrs: { type: 'button', 'aria-label': 'Buka tas' },
  }, [
    el('span', { class: 'quick-bag__art', html: art.backpack ?? '' }),
    el('span', { class: 'quick-bag__label', text: 'Tas' }),
  ]);

  const renderSlots = (): void => {
    list.replaceChildren(
      ...state.slots.map((slotData) => {
        const item = slotData.item;
        const shieldActive =
          item?.kind === 'heart_shield' &&
          shield?.active === true &&
          shield.itemId === item.id;
        const button = el('button', {
          class: `quick-slot${item ? ' quick-slot--filled' : ' quick-slot--empty'}${
            shieldActive ? ' quick-slot--shield-active' : ''
          }`,
          attrs: {
            type: 'button',
            'aria-label': shieldActive
              ? `${slotLabel(item)} Heart Shield aktif. Klik untuk menonaktifkan.`
              : slotLabel(item),
            title: item
              ? `${item.name} ×${item.quantity}${shieldActive ? ' · Aktif' : ''}`
              : 'Slot kosong',
            'data-slot': slotData.slot,
          },
        }, [
          el('span', { class: 'quick-slot__number', text: String(slotData.slot) }),
          item ? itemArt(item) : el('span', { class: 'quick-slot__plus', text: '+' }),
          item
            ? el('span', { class: 'quick-slot__badge', text: String(item.quantity) })
            : el('span', { class: 'quick-slot__empty-label', text: 'Kosong' }),
          shieldActive
            ? el('span', { class: 'quick-slot__shield-label', text: 'Aktif' })
            : null,
        ]);

        button.addEventListener('click', () => {
          if (!item || busy) return;
          void useSlotItem(item);
        });
        return button;
      }),
    );
  };

  const refresh = async (): Promise<void> => {
    try {
      state = await rewardsService.loadQuickItems();
      const attemptId = options.getShieldAttempt?.() ?? null;
      if (attemptId) {
        const status = await rewardsService.loadHeartShield(attemptId);
        shield = status.active ? status : null;
      } else {
        shield = null;
      }
      if (!destroyed) renderSlots();
    } catch (error) {
      if (destroyed) return;
      showToast(error instanceof Error ? error.message : 'Slot item gagal dimuat.', 'error');
    }
  };

  const toggleHeartShield = async (item: QuickItem): Promise<void> => {
    if (busy) return;

    if (shield?.active && shield.itemId === item.id && shield.activationId) {
      busy = true;
      try {
        await rewardsService.cancelHeartShield(shield.activationId);
        shield = null;
        renderSlots();
        showToast('Heart Shield dinonaktifkan. Item tidak berkurang.', 'default');
      } catch (error) {
        showToast(
          error instanceof Error ? error.message : 'Heart Shield gagal dinonaktifkan.',
          'error',
        );
      } finally {
        busy = false;
      }
      return;
    }

    if (shield?.active) {
      showToast('Nonaktifkan Heart Shield yang sedang aktif terlebih dahulu.', 'error');
      return;
    }

    const attemptId = options.getShieldAttempt?.() ?? null;
    const questionId = options.getQuestionId();
    if (!attemptId) {
      showToast(
        'Heart Shield hanya bisa diaktifkan saat mengerjakan lesson dengan Hearts.',
        'error',
      );
      return;
    }
    if (!questionId) {
      showToast('Soal belum siap. Tunggu permainan dimuat lalu coba lagi.', 'error');
      return;
    }

    busy = true;
    try {
      shield = await rewardsService.activateHeartShield(item.id, attemptId, questionId);
      renderSlots();
      showToast(
        shield.alreadyActive
          ? 'Heart Shield sudah aktif di sesi ini.'
          : `${item.name} aktif. Satu jawaban salah akan dilindungi.`,
        'success',
      );
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Heart Shield gagal diaktifkan.',
        'error',
      );
      await refresh();
    } finally {
      busy = false;
    }
  };

  const useSlotItem = async (item: QuickItem): Promise<void> => {
    if (busy) return;
    if (item.kind === 'heart_shield') {
      await toggleHeartShield(item);
      return;
    }
    if (item.kind !== 'hint_reveal') {
      busy = true;
      try {
        await rewardsStore.useItem(item.id);
        showToast(`${item.name} dipakai.`, 'success');
        await refresh();
        await rewardsStore.loadInventory(true);
      } catch (error) {
        showToast(error instanceof Error ? error.message : 'Item gagal dipakai.', 'error');
      } finally {
        busy = false;
      }
      return;
    }

    const questionId = options.getQuestionId();
    const context = options.getContext();
    if (!questionId || !context) {
      showToast('Soal belum siap. Tunggu permainan dimuat lalu coba lagi.', 'error');
      return;
    }

    if (revealForQuestion === questionId && lastReveal) {
      options.onReveal(lastReveal);
      return;
    }

    busy = true;
    try {
      const reveal = await rewardsService.useHint(item.id, context, questionId);
      revealForQuestion = questionId;
      lastReveal = reveal;
      options.onReveal(reveal);
      showToast(
        reveal.alreadyRevealed
          ? 'Bantuan soal ini sudah terbuka.'
          : `${item.name} dipakai. Sisa ${formatNumber(reveal.quantity)}.`,
        reveal.alreadyRevealed ? 'default' : 'success',
      );
      await refresh();
      await rewardsStore.loadInventory(true);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Bantuan gagal dibuka.', 'error');
      await refresh();
    } finally {
      busy = false;
    }
  };

  const openBag = async (): Promise<void> => {
    let inventory: InventoryItem[] = [];
    const backdrop = el('div', {
      class: 'dialog-backdrop item-bag-backdrop',
      attrs: { role: 'presentation' },
    });
    const closeButton = el('button', {
      class: 'item-bag__close',
      attrs: { type: 'button', 'aria-label': 'Tutup tas' },
      html: icon('x'),
    });
    const body = el('div', { class: 'item-bag__body' });
    const summary = el('p', { class: 'item-bag__summary', text: 'Memuat tas…' });
    const dialog = el('div', {
      class: 'dialog item-bag',
      attrs: {
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'item-bag-title',
      },
    }, [
      el('div', { class: 'item-bag__top' }, [
        el('div', {}, [
          el('span', { class: 'dialog__eyebrow' }, [
            el('span', { html: art.backpack ?? '' }),
            'Inventori',
          ]),
          el('h2', { class: 'dialog__title', attrs: { id: 'item-bag-title' }, text: 'Tas' }),
        ]),
        closeButton,
      ]),
      summary,
      body,
    ]);
    backdrop.append(dialog);

    let previousFocus: Element | null = document.activeElement;
    const close = (): void => {
      backdrop.remove();
      document.removeEventListener('keydown', onKey);
      if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
      previousFocus = null;
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') close();
    };

    closeButton.addEventListener('click', close);
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) close();
    });
    document.addEventListener('keydown', onKey);

    const renderInventory = (): void => {
      const total = inventory.reduce((sum, item) => sum + item.quantity, 0);
      summary.textContent = `${inventory.length} jenis item · ${formatNumber(total)} total di tas`;

      if (inventory.length === 0) {
        body.replaceChildren(
          el('div', { class: 'item-bag__empty' }, [
            el('span', { html: art.backpack ?? '' }),
            el('strong', { text: 'Tasmu masih kosong' }),
            el('p', {
              text: 'Beli item di Toko Lentera atau selesaikan event untuk mendapatkan hadiah item.',
            }),
          ]),
        );
        return;
      }

      body.replaceChildren(
        ...inventory.map((item) => {
          const actionRow = el('div', { class: 'item-bag__actions' });

          if (item.quantity > 0) {
            for (let slot = 1; slot <= 4; slot += 1) {
              const equipped = item.slot === slot;
              const button = el('button', {
                class: `item-bag__slot${equipped ? ' is-active' : ''}`,
                attrs: {
                  type: 'button',
                  'aria-label': equipped
                    ? `Lepas ${item.name} dari slot ${slot}`
                    : `Pasang ${item.name} ke slot ${slot}`,
                  'aria-pressed': String(equipped),
                },
                text: equipped ? `Slot ${slot} ✓` : `Slot ${slot}`,
              });
              button.addEventListener('click', () => {
                if (busy) return;
                busy = true;
                const request = equipped
                  ? rewardsService.clearQuickItem(slot)
                  : rewardsService.setQuickItem(slot, item.id);
                void request
                  .then(async (next) => {
                    state = next;
                    renderSlots();
                    await reloadInventory();
                    showToast(
                      equipped
                        ? `${item.name} dilepas dari slot ${slot}.`
                        : `${item.name} dipasang di slot ${slot}.`,
                      'success',
                    );
                  })
                  .catch((error: unknown) => {
                    showToast(
                      error instanceof Error ? error.message : 'Slot item gagal disimpan.',
                      'error',
                    );
                  })
                  .finally(() => {
                    busy = false;
                  });
              });
              actionRow.append(button);
            }
          }

          return el('article', {
            class: `item-bag__row${item.slot ? ' is-equipped' : ''}`,
          }, [
            itemArt(item),
            el('div', { class: 'item-bag__info' }, [
              el('div', { class: 'item-bag__name' }, [
                el('strong', { text: item.name }),
                el('span', { class: 'item-bag__qty', text: `×${formatNumber(item.quantity)}` }),
              ]),
              el('p', { text: item.description }),
              el('span', {
                class: `item-bag__status${item.slot ? ' is-equipped' : ''}`,
                text: item.slot ? `Terpasang di slot ${item.slot}` : 'Belum dipasang',
              }),
            ]),
            actionRow,
          ]);
        }),
      );
    };

    const reloadInventory = async (): Promise<void> => {
      try {
        const loaded = await rewardsService.loadInventory();
        inventory = loaded.items;
        renderInventory();
      } catch (error) {
        summary.textContent = error instanceof Error ? error.message : 'Tas gagal dimuat.';
        body.replaceChildren();
      }
    };

    document.body.append(backdrop);
    closeButton.focus({ preventScroll: true });
    await reloadInventory();
  };

  bag.addEventListener('click', () => void openBag());

  panel.append(
    el('div', { class: 'quick-items__head' }, [
      el('span', { class: 'quick-items__title', text: 'Item' }),
    ]),
    list,
    bag,
  );
  renderSlots();
  void refresh();

  return {
    element: panel,
    refresh,
    destroy: () => {
      destroyed = true;
      panel.remove();
    },
  };
}
