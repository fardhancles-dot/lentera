import type { PageModule } from '../app/router';
import { art, icon } from '../components/designArt';
import { Mascot } from '../components/designMascot';
import { showToast } from '../components/toast';
import { renderAppLayout } from '../layouts/appLayout';
import { socialService } from '../services/social.service';
import { notificationIndicatorsStore } from '../stores/notificationIndicators.store';
import { rewardsStore } from '../stores/rewards.store';
import { sessionStore } from '../stores/session.store';
import type { AchievementBoard, Quest } from '../types/rewards';
import type { ActiveEvent } from '../types/social';
import { el, formatNumber } from '../utils/dom';

const meta = { title: 'Misi & Event' };

/** Tab persis seperti halaman Misi di folder desain. */
const TABS = [
  {
    label: 'Semua Misi',
    icon: 'flag',
    title: 'Semua Misi',
    note: 'Misi harian dan mingguan yang sedang berjalan.',
  },
  {
    label: 'Misi Harian',
    icon: 'cal',
    title: 'Misi Harian',
    note: 'Selesaikan misi harian untuk mendapatkan poin tambahan!',
  },
  {
    label: 'Misi Mingguan',
    icon: 'cal',
    title: 'Misi Mingguan',
    note: 'Selesaikan misi mingguan untuk hadiah yang lebih besar!',
  },
  {
    label: 'Event Spesial',
    icon: 'star',
    title: 'Event Spesial',
    note: 'Event mingguan berhadiah Koin.',
  },
];

const THUMB_ART: Record<string, string> = {
  lesson: 'bookblue',
  practice: 'target2',
  xp: 'okbadge',
};

const THUMB_COLOR: Record<string, [string, string]> = {
  lesson: ['#e3f2ff', '#bfe0ff'],
  practice: ['#efe4ff', '#d9c4ff'],
  xp: ['#dff8cc', '#b7ecb0'],
};

const ACHIEVEMENT_ART = ['medal1', 'hexbook', 'hexgreen', 'hexcal', 'crown'];

function remainingLabel(iso: string): string {
  const end = new Date(iso).getTime();
  if (!Number.isFinite(end)) return '—';
  const diff = end - Date.now();
  if (diff <= 0) return 'Berakhir';
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diff % 3_600_000) / 60_000);
  if (days > 0) return `${days} hari`;
  if (hours > 0) return `${hours}j ${minutes}m`;
  return `${minutes}m`;
}

function metricLabel(metric: Quest['metric']): string {
  if (metric === 'lesson') return 'lesson';
  if (metric === 'practice') return 'latihan';
  return 'XP';
}

function questCard(
  quest: Quest,
  onClaim: (quest: Quest) => Promise<void>,
  onWork: () => void,
): HTMLElement {
  const artKey = THUMB_ART[quest.metric] ?? 'okbadge';
  const colors = THUMB_COLOR[quest.metric] ?? ['#dff8cc', '#b7ecb0'];
  const claimed = Boolean(quest.claimedAt);
  const percent =
    quest.target > 0 ? Math.min(100, Math.round((quest.progress / quest.target) * 100)) : 0;

  const thumb = el('span', { class: 'thumb' });
  thumb.style.setProperty('--t1', colors[0]);
  thumb.style.setProperty('--t2', colors[1]);
  thumb.innerHTML = art[artKey] ?? '';

  const bar = el('i', { class: 'bar' });
  const fill = el('u');
  fill.style.width = `${percent}%`;
  bar.append(fill);

  const text = el('div', { class: 'it-tx' }, [
    el('b', { text: quest.title }),
    el('small', {
      text: `${formatNumber(Math.min(quest.progress, quest.target))} / ${formatNumber(quest.target)} ${metricLabel(quest.metric)}`,
    }),
    bar,
  ]);

  const price = el('span', { class: 'price' });
  price.innerHTML =
    quest.rewardCoins > 0 || quest.rewardDiamonds === 0
      ? `${art.coin ?? ''}+${formatNumber(quest.rewardCoins)}`
      : `${art.diamond ?? ''}+${formatNumber(quest.rewardDiamonds)}`;

  const label = claimed ? 'Selesai' : quest.canClaim ? 'Klaim' : 'Kerjakan';
  const action = el('button', { class: 'btn', attrs: { type: 'button' } });
  action.innerHTML = label;
  action.append(el('span', { html: icon('arrow') }));
  action.disabled = claimed;

  action.addEventListener('click', () => {
    if (action.disabled) return;
    if (!quest.canClaim) {
      onWork();
      return;
    }
    action.disabled = true;
    action.textContent = 'Mengklaim…';
    void onClaim(quest).catch(() => {
      action.disabled = false;
      action.innerHTML = label;
      action.append(el('span', { html: icon('arrow') }));
    });
  });

  return el(
    'article',
    {
      class: 'item ms',
      attrs: {
        'aria-label': `${quest.title}. Progres ${Math.min(quest.progress, quest.target)} dari ${quest.target} ${metricLabel(quest.metric)}. Hadiah ${formatNumber(quest.rewardCoins)} Koin.`,
      },
    },
    [thumb, text, el('div', { class: 'it-buy' }, [price, action])],
  );
}

function eventCard(
  event: ActiveEvent,
  onClaim: () => Promise<void>,
  onWork: () => void,
): HTMLElement {
  const target = event.targetXp > 0 ? event.targetXp : 1;
  const percent = Math.min(100, Math.round((event.progress / target) * 100));

  const thumb = el('span', { class: 'thumb' });
  thumb.style.setProperty('--t1', '#fff1c9');
  thumb.style.setProperty('--t2', '#ffd670');
  thumb.innerHTML = art.island ?? '';

  const bar = el('i', { class: 'bar' });
  const fill = el('u');
  fill.style.width = `${percent}%`;
  bar.append(fill);

  const text = el('div', { class: 'it-tx' }, [
    el('b', { text: event.title }),
    el('small', {
      text: `${formatNumber(Math.min(event.progress, event.targetXp))} / ${formatNumber(event.targetXp)} XP mingguan`,
    }),
    bar,
  ]);

  const price = el('span', { class: 'price' });
  price.innerHTML = `${art.coin ?? ''}+${formatNumber(event.rewardCoins)}`;

  const label = event.claimed ? 'Selesai' : event.canClaim ? 'Klaim' : 'Kerjakan';
  const action = el('button', { class: 'btn', attrs: { type: 'button' } });
  action.innerHTML = label;
  action.append(el('span', { html: icon('arrow') }));
  action.disabled = event.claimed;

  action.addEventListener('click', () => {
    if (action.disabled) return;
    if (!event.canClaim) {
      onWork();
      return;
    }
    action.disabled = true;
    action.textContent = 'Mengklaim…';
    void onClaim().finally(() => {
      if (!action.isConnected) return;
      action.disabled = false;
      action.innerHTML = label;
      action.append(el('span', { html: icon('arrow') }));
    });
  });

  return el(
    'article',
    {
      class: 'item ms',
      attrs: {
        'aria-label': `${event.title}. Progres ${Math.min(event.progress, event.targetXp)} dari ${event.targetXp} XP. Hadiah ${formatNumber(event.rewardCoins)} Koin.`,
      },
    },
    [thumb, text, el('div', { class: 'it-buy' }, [price, action])],
  );
}

/** Blok Prestasi memakai komponen yang sama dengan kartu Prestasi di Profil. */
function achievementsBlock(board: AchievementBoard): HTMLElement {
  const title = el('h3');
  title.innerHTML = `${art.star ?? ''}<span>Prestasi</span>`;

  const counter = el('span', {
    class: 'pf-all',
    text: `${formatNumber(board.unlockedCount)} / ${formatNumber(board.total)} terbuka`,
  });

  const badges = el('div', { class: 'pf-badges' });

  if (board.achievements.length === 0) {
    const empty = el('div', { class: 'pf-b' });
    empty.innerHTML = art.medal1 ?? '';
    empty.append(el('b', { text: 'Belum ada prestasi' }));
    badges.append(empty);
  } else {
    badges.append(
      ...board.achievements.map((achievement, index) => {
        const badge = el('div', {
          class: 'pf-b',
          attrs: {
            title: `${achievement.description} (${formatNumber(achievement.progress)} / ${formatNumber(achievement.target)})`,
          },
        });
        badge.innerHTML = art[ACHIEVEMENT_ART[index % ACHIEVEMENT_ART.length]!] ?? '';
        badge.append(el('b', { text: achievement.title }));
        return badge;
      }),
    );
  }

  return el('section', { class: 'pf-ach ms-ach' }, [el('header', {}, [title, counter]), badges]);
}

function render(ctx: Parameters<PageModule['render']>[0]): void {
  const user = sessionStore.getState().user;
  if (!user) return;

  let disposed = false;
  ctx.onCleanup(() => {
    disposed = true;
  });

  let activeTab = 0;

  /* ---------- Hero ---------- */
  const hello = el('span', { class: 'hello ic' });
  hello.innerHTML = `${icon('flag')}Misi`;

  const sub = el('p', { class: 'sub' });
  sub.innerHTML = 'Selesaikan misi, kumpulkan poin,<br>dan dapatkan hadiah menarik!';

  const mascotWrap = el('span', { html: Mascot('flag') });

  const hero = el('section', { class: 'hero ms-hero' }, [
    hello,
    el('h1', { class: 'name', text: 'Misi & Event' }),
    sub,
    mascotWrap.firstElementChild ?? el('span'),
  ]);

  /* ---------- Tab + panel ---------- */
  const tabs = el('nav', { class: 'tabs', attrs: { 'aria-label': 'Kategori misi' } });
  const panel = el('section', { class: 'ms-panel', attrs: { id: 'ms-panel' } });

  const tabButtons = TABS.map((tab, index) => {
    const button = el('button', { class: 'tab', attrs: { type: 'button' } });
    button.innerHTML = `${icon(tab.icon, index ? 'ico' : 'ico fill')}${tab.label}`;
    button.addEventListener('click', () => {
      if (activeTab === index) return;
      activeTab = index;
      paintTabs();
      paintPanel();
    });
    return { index, button };
  });

  const paintTabs = (): void => {
    for (const { index, button } of tabButtons) {
      const on = index === activeTab;
      button.classList.toggle('on', on);
      button.setAttribute('aria-pressed', String(on));
    }
  };

  /* ---------- Banner event (data nyata) ---------- */
  let activeEvent: ActiveEvent | null = null;
  let eventStatus: 'loading' | 'ready' | 'error' = 'loading';
  let eventError = '';

  const eventTitle = el('b');
  const eventBody = el('p');
  const eventStatusText = el('span');

  const setEventStatus = (text: string): void => {
    eventStatusText.replaceChildren('Status: ', el('b', { text }));
  };

  const eventPanel = el('section', { class: 'ms-event' }, [
    el('span', { html: art.island ?? '' }),
    el('div', { class: 'ev' }, [eventTitle, eventBody]),
    el('div', { class: 'ms-exp' }, [el('span', { html: icon('clock') }), eventStatusText]),
  ]);

  const paintEventBanner = (): void => {
    eventTitle.replaceChildren(
      el('span', { html: icon('star') }),
      document.createTextNode(activeEvent ? `Event Spesial: ${activeEvent.title}` : 'Event Spesial'),
    );
    if (eventStatus === 'loading') {
      eventBody.textContent = 'Memuat event yang sedang berjalan…';
      setEventStatus('Memuat');
      return;
    }
    if (eventStatus === 'error') {
      eventBody.textContent = 'Event belum dapat dimuat. Coba lagi nanti.';
      setEventStatus('Tidak tersedia');
      return;
    }
    if (!activeEvent) {
      eventBody.textContent = 'Belum ada event yang berjalan saat ini.';
      setEventStatus('Belum ada event');
      return;
    }
    eventBody.textContent =
      activeEvent.description || 'Selesaikan tantangan event untuk mendapatkan hadiah.';
    setEventStatus(
      activeEvent.claimed ? 'Sudah diklaim' : activeEvent.canClaim ? 'Siap diklaim' : 'Berjalan',
    );
  };

  const eventButton = el('button', { class: 'btn', attrs: { type: 'button' } });
  eventButton.innerHTML = 'Lihat Event';
  eventButton.append(el('span', { html: icon('arrow') }));
  eventButton.addEventListener('click', () => {
    activeTab = 3;
    paintTabs();
    paintPanel();
  });
  eventPanel.append(eventButton);

  const content = el('section', { class: 'content mission' }, [hero, tabs, panel, eventPanel]);

  renderAppLayout(ctx, { active: 'quests', title: 'Misi', content });

  /* ---------- Data misi nyata ---------- */
  const claim = async (quest: Quest): Promise<void> => {
    try {
      const result = await rewardsStore.claimQuest(quest.id);
      if (disposed) return;
      if (result.alreadyClaimed) {
        showToast('Hadiah misi ini sudah kamu klaim.', 'default');
      } else {
        const parts = [
          result.coinsAwarded > 0 ? `+${formatNumber(result.coinsAwarded)} Koin` : '',
          result.diamondsAwarded > 0 ? `+${formatNumber(result.diamondsAwarded)} Diamond` : '',
        ].filter(Boolean);
        showToast(`Hadiah diterima: ${parts.join(' dan ')}.`, 'success');
      }
      await load();
    } catch (error) {
      if (!disposed) {
        showToast(error instanceof Error ? error.message : 'Klaim misi gagal.', 'error');
      }
      throw error;
    }
  };

  const paintPanel = (): void => {
    const state = rewardsStore.getState();
    const tab = TABS[activeTab]!;

    panel.replaceChildren();

    const head = el('header', {});
    const headIcon = el('span', { class: 'ms-ic' });
    headIcon.innerHTML = icon(tab.icon);
    head.append(headIcon, el('div', {}, [el('h3', { text: tab.title }), el('small', { text: tab.note })]));

    const quests = state.quests?.quests ?? [];
    const visible =
      activeTab === 1
        ? quests.filter((quest) => quest.cadence === 'daily')
        : activeTab === 2
          ? quests.filter((quest) => quest.cadence === 'weekly')
          : activeTab === 3
            ? []
            : quests;

    const end =
      activeTab === 3
        ? activeEvent?.endsAt
        : visible
            .map((quest) => quest.periodEnd)
            .filter(Boolean)
            .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())[0];

    if (end) {
      const left = el('div', { class: 'ms-left' });
      left.innerHTML = `${icon('clock')}<em>Berakhir dalam:</em><i class="badge">${remainingLabel(end)}</i>`;
      head.append(left);
    }

    panel.append(head);

    const grid = el('div', { class: 'ms-grid' });

    if (activeTab === 3) {
      if (eventStatus === 'loading') {
        grid.append(el('p', { class: 'empty', text: 'Memuat event…' }));
      } else if (eventStatus === 'error') {
        grid.append(
          el('p', {
            class: 'empty',
            text: `${eventError || 'Event gagal dimuat.'} Tekan untuk coba lagi.`,
          }),
        );
        grid.firstElementChild?.addEventListener('click', () => void loadEvent());
      } else if (!activeEvent) {
        grid.append(el('p', { class: 'empty', text: 'Belum ada event yang berjalan saat ini.' }));
      } else {
        grid.append(eventCard(activeEvent, claimEvent, () => ctx.navigate('/learn')));
      }
    } else if (state.questsStatus === 'error') {
      grid.append(
        el('p', {
          class: 'empty',
          text: `${state.questsError ?? 'Misi gagal dimuat.'} Tekan untuk coba lagi.`,
        }),
      );
      grid.firstElementChild?.addEventListener('click', () => void load());
    } else if (!state.quests) {
      grid.append(el('p', { class: 'empty', text: 'Memuat misi…' }));
    } else if (visible.length === 0) {
      grid.append(el('p', { class: 'empty', text: 'Belum ada misi di kategori ini.' }));
    } else {
      grid.append(
        ...visible.map((quest) => questCard(quest, claim, () => ctx.navigate('/learn'))),
      );
    }

    panel.append(grid);

    if (state.achievements) panel.append(achievementsBlock(state.achievements));
  };

  const claimEvent = async (): Promise<void> => {
    try {
      const result = await socialService.claimEventReward();
      if (disposed) return;
      showToast(
        result.alreadyClaimed
          ? 'Hadiah event ini sudah kamu klaim.'
          : `Hadiah event diterima: +${formatNumber(result.coinsAwarded)} Koin.`,
        result.alreadyClaimed ? 'default' : 'success',
      );
      void notificationIndicatorsStore.refresh();
      await loadEvent();
      await rewardsStore.loadQuests(true);
    } catch (error) {
      if (!disposed) {
        showToast(error instanceof Error ? error.message : 'Klaim event gagal.', 'error');
      }
    }
  };

  const loadEvent = async (): Promise<void> => {
    eventStatus = 'loading';
    activeEvent = null;
    paintEventBanner();
    if (activeTab === 3) paintPanel();
    try {
      const event = await socialService.getActiveEvent();
      if (disposed) return;
      activeEvent = event;
      eventStatus = 'ready';
      eventError = '';
    } catch (error) {
      if (disposed) return;
      activeEvent = null;
      eventStatus = 'error';
      eventError = error instanceof Error ? error.message : 'Event gagal dimuat.';
    }
    paintEventBanner();
    if (activeTab === 3) paintPanel();
  };

  const load = async (): Promise<void> => {
    panel.replaceChildren(el('p', { class: 'empty', text: 'Memuat misi…' }));
    await Promise.all([rewardsStore.loadQuests(true), rewardsStore.loadAchievements(true)]);
    if (disposed) return;
    if (rewardsStore.getState().achievementsStatus === 'ready') {
      void notificationIndicatorsStore.markAchievementsSeen();
    }
    paintPanel();
  };

  tabs.replaceChildren(...tabButtons.map(({ button }) => button));
  paintTabs();
  paintEventBanner();
  paintPanel();
  void load();
  void loadEvent();
}

export { meta, render };
