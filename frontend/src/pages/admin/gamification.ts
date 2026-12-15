import { art } from '../../components/designArt';
import { icon, iconName } from '../../components/icons';
import { showToast } from '../../components/toast';
import { adminService } from '../../services/admin.service';
import type {
  AdminDiamondOverview,
  AdminExchangeRate,
  AdminGamification,
  AdminHeartSettings,
} from '../../types/admin';
import type { Json } from '../../types/database';
import { el, formatNumber } from '../../utils/dom';
import type { AdminSectionContext } from './ui';
import {
  badge,
  button,
  checkbox,
  errorState,
  field,
  formGrid,
  input,
  loading,
  metric,
  openDialog,
  panel,
  select,
  table,
  textarea,
  toLocalInput,
  valueOf,
  boolOf,
  numOf,
} from './ui';

type FieldType = 'text' | 'number' | 'boolean' | 'select' | 'textarea' | 'date' | 'datetime';
interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  options?: Array<{ value: string; label: string }>;
  hint?: string;
  required?: boolean;
}
interface CatalogConfig {
  kind: string;
  label: string;
  fields: FieldDef[];
  columns: Array<{ key: string; label: string; render?: (value: unknown, item: Record<string, unknown>) => string }>;
}

const CONFIGS: CatalogConfig[] = [
  {
    kind: 'quest',
    label: 'Quest & Misi',
    fields: [
      { key: 'code', label: 'Kode unik', type: 'text', required: true },
      { key: 'title', label: 'Judul', type: 'text', required: true },
      { key: 'cadence', label: 'Jadwal', type: 'select', options: [
        { value: 'daily', label: 'Harian' }, { value: 'weekly', label: 'Mingguan' },
      ] },
      { key: 'metric', label: 'Metric', type: 'select', options: [
        { value: 'xp', label: 'XP' }, { value: 'lesson', label: 'Lesson selesai' },
        { value: 'practice', label: 'Latihan selesai' },
      ], hint: 'Hanya metric yang dihitung mesin quest.' },
      { key: 'target', label: 'Target', type: 'number' },
      { key: 'rewardCoins', label: 'Hadiah Koin', type: 'number' },
      { key: 'icon', label: 'Ikon', type: 'text' },
      { key: 'sortOrder', label: 'Urutan', type: 'number' },
      { key: 'description', label: 'Deskripsi', type: 'textarea' },
      { key: 'isActive', label: 'Aktif', type: 'boolean' },
    ],
    columns: [
      { key: 'title', label: 'Misi' }, { key: 'cadence', label: 'Jadwal' },
      { key: 'metric', label: 'Metric' }, { key: 'target', label: 'Target' },
      { key: 'rewardCoins', label: 'Koin' }, { key: 'claims', label: 'Klaim' },
      { key: 'isActive', label: 'Status' },
    ],
  },
  {
    kind: 'achievement',
    label: 'Achievement',
    fields: [
      { key: 'code', label: 'Kode unik', type: 'text', required: true },
      { key: 'title', label: 'Judul', type: 'text', required: true },
      { key: 'metric', label: 'Metric', type: 'select', options: [
        { value: 'xp', label: 'XP' }, { value: 'lesson', label: 'Lesson' },
        { value: 'practice', label: 'Latihan' }, { value: 'streak', label: 'Streak' },
        { value: 'level', label: 'Level' },
      ] },
      { key: 'target', label: 'Target', type: 'number' },
      { key: 'icon', label: 'Ikon', type: 'text' },
      { key: 'sortOrder', label: 'Urutan', type: 'number' },
      { key: 'description', label: 'Deskripsi', type: 'textarea' },
      { key: 'isActive', label: 'Aktif', type: 'boolean' },
    ],
    columns: [
      { key: 'title', label: 'Achievement' }, { key: 'metric', label: 'Metric' },
      { key: 'target', label: 'Target' }, { key: 'unlocked', label: 'Dibuka' },
      { key: 'isActive', label: 'Status' },
    ],
  },
  {
    kind: 'shop_item',
    label: 'Item & Bantuan',
    fields: [
      { key: 'slug', label: 'Slug unik', type: 'text', required: true },
      { key: 'name', label: 'Nama item', type: 'text', required: true },
    ],
    columns: [
      { key: 'icon', label: 'Ikon', render: (value) => String(value || 'bag') },
      { key: 'name', label: 'Nama Item' },
      { key: 'category', label: 'Kategori' },
      {
        key: 'effectType',
        label: 'Tipe Efek',
        render: (value) => (value ? String(value) : '—'),
      },
      {
        key: 'priceCoins',
        label: 'Harga',
        render: (value, item) =>
          item.currency === 'diamonds'
            ? `${formatNumber(Number(item.priceDiamonds ?? 0))} Diamond`
            : `${formatNumber(Number(value ?? 0))} Koin`,
      },
      {
        key: 'currency',
        label: 'Mata Uang',
        render: (value) => (value === 'diamonds' ? 'Diamond' : 'Koin'),
      },
      { key: 'isShopVisible', label: 'Toko' },
      { key: 'isEventReward', label: 'Event' },
      { key: 'isActive', label: 'Status' },
    ],
  },
  {
    kind: 'player_level',
    label: 'Level Pemain',
    fields: [
      { key: 'level', label: 'Level', type: 'number', hint: '1–30. Level 1 wajib 0 XP.' },
      { key: 'title', label: 'Nama level', type: 'text', required: true },
      { key: 'xpRequired', label: 'Ambang XP', type: 'number' },
      { key: 'rewardCoins', label: 'Hadiah Koin', type: 'number' },
    ],
    columns: [
      { key: 'level', label: 'Level' }, { key: 'title', label: 'Nama' },
      { key: 'xpRequired', label: 'Ambang XP' }, { key: 'rewardCoins', label: 'Koin' },
    ],
  },
  {
    kind: 'streak_milestone',
    label: 'Streak',
    fields: [
      { key: 'days', label: 'Hari', type: 'number' },
      { key: 'title', label: 'Judul', type: 'text', required: true },
      { key: 'rewardCoins', label: 'Hadiah Koin', type: 'number' },
      { key: 'icon', label: 'Ikon', type: 'text' },
      { key: 'sortOrder', label: 'Urutan', type: 'number' },
    ],
    columns: [
      { key: 'days', label: 'Hari' }, { key: 'title', label: 'Milestone' },
      { key: 'rewardCoins', label: 'Koin' }, { key: 'icon', label: 'Ikon' },
    ],
  },
  {
    kind: 'league_tier',
    label: 'Liga',
    fields: [
      { key: 'tier', label: 'Tier', type: 'number', hint: '1–10.' },
      { key: 'name', label: 'Nama liga', type: 'text', required: true },
      { key: 'accent', label: 'Warna aksen', type: 'text', hint: 'Format #RRGGBB.' },
      { key: 'sortOrder', label: 'Urutan', type: 'number' },
    ],
    columns: [
      { key: 'tier', label: 'Tier' }, { key: 'name', label: 'Nama' },
      { key: 'accent', label: 'Aksen' }, { key: 'sortOrder', label: 'Urutan' },
    ],
  },
  {
    kind: 'event',
    label: 'Event',
    fields: [
      { key: 'weekStart', label: 'Minggu mulai', type: 'date', required: true },
      { key: 'title', label: 'Judul', type: 'text', required: true },
      { key: 'description', label: 'Deskripsi', type: 'textarea' },
      { key: 'targetXp', label: 'Target XP', type: 'number' },
      { key: 'rewardCoins', label: 'Hadiah Koin', type: 'number' },
      { key: 'rewardXp', label: 'Hadiah XP', type: 'number' },
      { key: 'startsAt', label: 'Mulai', type: 'datetime' },
      { key: 'endsAt', label: 'Selesai', type: 'datetime' },
      { key: 'isActive', label: 'Aktif', type: 'boolean' },
    ],
    columns: [
      { key: 'weekStart', label: 'Minggu' }, { key: 'title', label: 'Event' },
      { key: 'targetXp', label: 'Target' }, { key: 'rewardCoins', label: 'Koin' },
      { key: 'rewardItemName', label: 'Hadiah Item', render: (value) => String(value || 'Tanpa item') },
      { key: 'rewardItemQuantity', label: 'Jumlah Item' },
      { key: 'isActive', label: 'Status' }, { key: 'claims', label: 'Klaim' },
    ],
  },
];

let lastCatalogKind = CONFIGS[0]!.kind;

function text(value: unknown): string {
  if (typeof value === 'number') return formatNumber(value);
  if (typeof value === 'boolean') return value ? 'Aktif' : 'Nonaktif';
  return typeof value === 'string' ? value : '—';
}

function adminFormField(label: string, control: HTMLElement, hint?: string): HTMLElement {
  return el('div', { class: 'admin-field' }, [
    el('span', { class: 'admin-field__label', text: label }),
    control,
    hint ? el('span', { class: 'form-hint', text: hint }) : null,
  ]);
}

function rarityPicker(current: unknown): HTMLElement {
  const selected = current === 'rare' || current === 'legendary' ? current : 'common';
  const grid = el('div', {
    class: 'admin-rarity-grid',
    attrs: { role: 'radiogroup', 'aria-label': 'Kategori Rarity Produk' },
  });

  for (const option of [
    { value: 'common', label: 'COMMON', note: 'Silver' },
    { value: 'rare', label: 'RARE', note: 'Ungu' },
    { value: 'legendary', label: 'LEGENDARY', note: 'Emas' },
  ]) {
    const radio = input('rarity', option.value, 'radio');
    radio.className = 'admin-rarity-card__radio';
    radio.checked = option.value === selected;
    grid.append(
      el('label', { class: `admin-rarity-card admin-rarity-card--${option.value}` }, [
        radio,
        el('span', { class: 'admin-rarity-card__swatch' }),
        el('strong', { class: 'admin-rarity-card__label', text: option.label }),
        el('span', { class: 'admin-rarity-card__note', text: option.note }),
      ]),
    );
  }

  return grid;
}

interface ProductPhotoField {
  element: HTMLElement;
  getSelection: () => { file: File | null; removed: boolean };
}

function productPhotoField(currentUrl: string, iconKey: string): ProductPhotoField {
  let selectedFile: File | null = null;
  let removed = false;
  let objectUrl: string | null = null;

  const preview = el('span', { class: 'admin-product-photo__preview' });
  const status = el('span', { class: 'form-hint', text: currentUrl ? 'Foto tersimpan.' : 'Belum ada foto produk.' });
  const fileInput = input('productPhoto', '', 'file', {
    accept: 'image/jpeg,image/png,image/webp',
  });
  fileInput.className = 'admin-product-photo__input';
  fileInput.hidden = true;

  const choose = el('button', { class: 'btn btn--secondary btn--sm', attrs: { type: 'button' } }, [
    icon('plus', 16),
    currentUrl ? 'Ganti Foto' : 'Upload Foto',
  ]);
  const remove = el('button', { class: 'btn btn--ghost btn--sm', attrs: { type: 'button' } }, [
    'Hapus Foto',
  ]);
  remove.disabled = !currentUrl;

  const paint = (url: string | null): void => {
    const fallback = el('span', { class: 'admin-product-photo__fallback' }, [
      icon(iconName(iconKey, 'bag'), 30),
    ]);
    const nodes: Node[] = [fallback];
    if (url) {
      const image = el('img', { attrs: { src: url, alt: 'Pratinjau foto produk' } });
      image.addEventListener('load', () => preview.classList.add('has-image'));
      image.addEventListener('error', () => {
        preview.classList.remove('has-image');
        image.remove();
      });
      nodes.push(image);
    } else {
      preview.classList.remove('has-image');
    }
    preview.replaceChildren(...nodes);
  };

  paint(currentUrl || null);

  choose.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0] ?? null;
    if (!file) return;
    selectedFile = file;
    removed = false;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(file);
    paint(objectUrl);
    status.textContent = `${file.name} · akan disimpan saat produk disimpan.`;
    choose.replaceChildren(icon('refresh', 16), 'Ganti Foto');
    remove.disabled = false;
  });
  remove.addEventListener('click', () => {
    selectedFile = null;
    removed = true;
    fileInput.value = '';
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
    paint(null);
    status.textContent = 'Foto akan dihapus saat produk disimpan.';
    choose.replaceChildren(icon('plus', 16), 'Upload Foto');
    remove.disabled = true;
  });

  return {
    element: adminFormField(
      'Foto Produk',
      el('div', { class: 'admin-product-photo' }, [
        preview,
        el('div', { class: 'admin-product-photo__body' }, [
          el('div', { class: 'admin-product-photo__actions' }, [choose, remove, fileInput]),
          status,
        ]),
      ]),
      'JPG, JPEG, PNG, atau WebP maksimal 5 MB. Tanpa foto, ikon produk dipakai otomatis.',
    ),
    getSelection: () => ({ file: selectedFile, removed }),
  };
}

function openShopItemEditor(
  item: Record<string, unknown> | null,
  onDone: () => void,
): void {
  const currentUrl = typeof item?.imageUrl === 'string' ? item.imageUrl : '';
  const currentPath = typeof item?.imagePath === 'string' ? item.imagePath : '';
  const photo = productPhotoField(currentUrl, String(item?.icon ?? 'bag'));

  const numValue = (key: string, fallback = 0) =>
    typeof item?.[key] === 'number' ? (item[key] as number) : fallback;

  const content = el('div', {}, [
    item?.id ? el('input', { attrs: { type: 'hidden', name: 'id', value: String(item.id) } }) : null,
    formGrid([
      field('Slug unik', input('slug', text(item?.slug), 'text', { required: true, maxlength: '60' }), 'Dipakai sebagai kode item yang sama di toko, tas, slot, dan event.'),
      field('Nama item', input('name', text(item?.name), 'text', { required: true, maxlength: '80' })),
      field('Kategori', select('category', [
        { value: 'support', label: 'Item Pendukung' },
        { value: 'skin', label: 'Skin Karakter' },
        { value: 'frame', label: 'Frame Avatar' },
        { value: 'special', label: 'Paket Spesial' },
      ], text(item?.category) || 'support')),
      field('Jenis item', select('kind', [
        { value: 'hint_reveal', label: 'Lampu Petunjuk (hint)' },
        { value: 'heart_potion', label: 'Heart potion' },
        { value: 'streak_freeze', label: 'Streak freeze' },
        { value: 'heart_shield', label: 'Heart Shield (pelindung nyawa)' },
      ], text(item?.kind) || 'hint_reveal')),
      field('Tipe efek', select('effectType', [
        { value: '', label: 'Tanpa efek' },
        { value: 'hint_reveal_answer', label: 'hint_reveal_answer (buka jawaban)' },
        { value: 'shield_wrong_answer', label: 'shield_wrong_answer (lindungi satu jawaban salah)' },
      ], text(item?.effectType)), 'Hanya tipe efek yang sudah didukung mesin game yang bisa dipakai.'),
      field('Mata uang', select('currency', [
        { value: 'coins', label: 'Koin' },
        { value: 'diamonds', label: 'Diamond' },
      ], text(item?.currency) || 'coins')),
      field('Harga Koin', input('priceCoins', numValue('priceCoins'), 'number', { min: '0' })),
      field('Harga Diamond', input('priceDiamonds', numValue('priceDiamonds'), 'number', { min: '0' })),
      field('Batas tumpuk', input('maxStack', numValue('maxStack', 1), 'number', { min: '1', max: '20' })),
      field('Jumlah hadiah event', input('eventRewardQuantity', numValue('eventRewardQuantity', 3), 'number', { min: '1', max: '99' })),
      field('Penggunaan per item', input('usesPerItem', numValue('usesPerItem', 1), 'number', { min: '1', max: '99' })),
      field('Ikon bawaan', input('icon', text(item?.icon) || 'bulb'), 'Dipakai bila foto tidak ada atau gagal dimuat.'),
      field('Urutan', input('sortOrder', numValue('sortOrder'), 'number', { min: '0' })),
      field('Deskripsi', textarea('description', text(item?.description), 3)),
      checkbox('isActive', typeof item?.isActive === 'boolean' ? item.isActive : true, 'Aktif di katalog'),
      checkbox('isShopVisible', typeof item?.isShopVisible === 'boolean' ? item.isShopVisible : true, 'Dijual di Toko Lentera'),
      checkbox('isEventReward', typeof item?.isEventReward === 'boolean' ? item.isEventReward : false, 'Bisa dipilih sebagai hadiah event'),
      checkbox('isUsableInGameplay', typeof item?.isUsableInGameplay === 'boolean' ? item.isUsableInGameplay : true, 'Bisa digunakan saat gameplay'),
      checkbox('isConsumable', typeof item?.isConsumable === 'boolean' ? item.isConsumable : true, 'Sekali pakai (jumlah berkurang saat digunakan)'),
    ]),
    adminFormField('Kategori Rarity Produk', rarityPicker(item?.rarity), 'Warna card mengikuti kategori ini secara otomatis.'),
    photo.element,
    field('Alasan', input('reason', '', 'text', { minlength: '3', maxlength: '160', placeholder: 'Alasan perubahan' }), 'Wajib untuk audit log.'),
  ]);

  openDialog({
    title: `${item ? 'Edit' : 'Tambah'} Item`,
    subtitle: 'Satu katalog ini dipakai Toko, Tas, slot gameplay, dan hadiah event.',
    content,
    submitLabel: 'Simpan',
    onSubmit: async (form) => {
      const data = new FormData(form);
      const reason = valueOf(data, 'reason');
      if (reason.length < 3) throw new Error('Alasan minimal 3 karakter.');
      const selection = photo.getSelection();

      let uploaded: { url: string; path: string } | null = null;
      if (selection.file) {
        uploaded = await adminService.uploadProductImage(selection.file);
      }

      const payload: Record<string, unknown> = {
        ...(item?.id ? { id: item.id } : {}),
        slug: valueOf(data, 'slug'),
        name: valueOf(data, 'name'),
        kind: valueOf(data, 'kind'),
        category: valueOf(data, 'category'),
        effectType: valueOf(data, 'effectType'),
        currency: valueOf(data, 'currency'),
        priceCoins: numOf(data, 'priceCoins'),
        priceDiamonds: numOf(data, 'priceDiamonds'),
        maxStack: numOf(data, 'maxStack'),
        eventRewardQuantity: numOf(data, 'eventRewardQuantity'),
        usesPerItem: numOf(data, 'usesPerItem'),
        icon: valueOf(data, 'icon'),
        sortOrder: numOf(data, 'sortOrder'),
        description: valueOf(data, 'description'),
        isActive: boolOf(data, 'isActive'),
        isShopVisible: boolOf(data, 'isShopVisible'),
        isEventReward: boolOf(data, 'isEventReward'),
        isUsableInGameplay: boolOf(data, 'isUsableInGameplay'),
        isConsumable: boolOf(data, 'isConsumable'),
        rarity: valueOf(data, 'rarity'),
        imageUrl: uploaded?.url ?? currentUrl,
        imagePath: uploaded?.path ?? currentPath,
      };
      if (selection.removed && !uploaded) {
        payload.imageUrl = '';
        payload.imagePath = '';
      }

      try {
        await adminService.saveItem(payload as Json, reason);
      } catch (error) {
        if (uploaded) {
          await adminService.removeProductImage(uploaded.path).catch(() => undefined);
        }
        throw error;
      }

      const nextPath = String(payload.imagePath ?? '');
      if (currentPath && currentPath !== nextPath) {
        await adminService.removeProductImage(currentPath).catch(() => undefined);
      }
      showToast('Item katalog tersimpan.', 'success');
      onDone();
    },
  });
}

function openCatalogEditor(
  config: CatalogConfig,
  item: Record<string, unknown> | null,
  onDone: () => void,
  items: Record<string, unknown>[] = [],
): void {
  const fields: HTMLElement[] = [];
  for (const definition of config.fields) {
    const raw = item?.[definition.key];
    if (definition.type === 'boolean') {
      fields.push(checkbox(definition.key, typeof raw === 'boolean' ? raw : true, definition.label));
    } else if (definition.type === 'select') {
      fields.push(field(definition.label, select(definition.key, definition.options ?? [], text(raw)), definition.hint));
    } else if (definition.type === 'textarea') {
      fields.push(field(definition.label, textarea(definition.key, typeof raw === 'string' ? raw : '', 3)));
    } else if (definition.type === 'datetime') {
      fields.push(field(definition.label, input(definition.key, toLocalInput(typeof raw === 'string' ? raw : ''), 'datetime-local')));
    } else {
      const type = definition.type === 'number' ? 'number' : definition.type === 'date' ? 'date' : 'text';
      const value = raw === null || raw === undefined ? '' : String(raw);
      fields.push(field(definition.label, input(definition.key, value, type, { required: definition.required ?? false }), definition.hint));
    }
  }
  if (config.kind === 'event') {
    fields.push(
      field(
        'Item hadiah event',
        select(
          'rewardItemId',
          [
            { value: '', label: 'Tanpa item' },
            ...items
              .filter((entry) => entry.isEventReward && entry.isActive && !entry.archivedAt)
              .map((entry) => ({
                value: String(entry.id ?? ''),
                label: String(entry.name ?? 'Item'),
              })),
          ],
          text(item?.rewardItemId),
        ),
        'Item diambil dari katalog Item & Bantuan yang sama dengan toko dan tas.',
      ),
      field(
        'Jumlah item hadiah',
        input('rewardItemQuantity', Number(item?.rewardItemQuantity ?? 1), 'number', {
          min: '1',
          max: '99',
        }),
      ),
    );
  }

  const content = el('div', {}, [
    item?.id ? el('input', { attrs: { type: 'hidden', name: 'id', value: String(item.id) } }) : null,
    config.kind === 'player_level' || config.kind === 'streak_milestone' || config.kind === 'league_tier'
      ? el('p', { class: 'form-hint', text: 'Baris ini memakai kunci alami (level/hari/tier). Edit nilai yang sudah ada atau tambahkan kunci baru.' })
      : null,
    formGrid(fields),
    field('Alasan', input('reason', '', 'text', { minlength: '3', maxlength: '160', placeholder: 'Alasan perubahan' }), 'Wajib untuk audit log.'),
  ]);

  openDialog({
    title: `${item ? 'Edit' : 'Tambah'} ${config.label}`,
    subtitle: 'Perubahan langsung dibaca gameplay; transaksi lama tidak diubah.',
    content,
    submitLabel: 'Simpan',
    onSubmit: async (form) => {
      const data = new FormData(form);
      const reason = valueOf(data, 'reason');
      if (reason.length < 3) throw new Error('Alasan minimal 3 karakter.');
      const payload: Record<string, unknown> = {};
      if (item?.id) payload.id = item.id;
      for (const definition of config.fields) {
        if (definition.type === 'boolean') payload[definition.key] = boolOf(data, definition.key);
        else if (definition.type === 'number') payload[definition.key] = numOf(data, definition.key);
        else if (definition.type === 'datetime') payload[definition.key] = new Date(valueOf(data, definition.key)).toISOString();
        else payload[definition.key] = valueOf(data, definition.key);
      }
      const saved = await adminService.saveGameCatalog(config.kind, payload as Json, reason);
      if (config.kind === 'event') {
        const eventId = String(saved.id ?? item?.id ?? '');
        if (eventId) {
          const rewardItemId = valueOf(data, 'rewardItemId');
          await adminService.setEventReward(
            eventId,
            rewardItemId || null,
            numOf(data, 'rewardItemQuantity') || 1,
            reason,
          );
        }
      }
      showToast('Katalog gamifikasi tersimpan.', 'success');
      onDone();
    },
  });
}

const HEART_PRESETS = [5, 10, 15, 20, 30, 45, 60, 90, 120];

function heartSettingsPanel(
  settings: AdminHeartSettings,
  onSaved: (settings: AdminHeartSettings) => void,
): HTMLElement {
  const minutes = input('regenerationMinutes', settings.regenerationMinutes, 'number', {
    min: '1',
    max: '1440',
    step: '1',
    required: true,
  });
  const preset = select(
    'heartPreset',
    [
      { value: '', label: 'Pilih durasi cepat' },
      ...HEART_PRESETS.map((value) => ({ value: String(value), label: `${value} menit` })),
    ],
    HEART_PRESETS.includes(settings.regenerationMinutes)
      ? String(settings.regenerationMinutes)
      : '',
  );
  preset.addEventListener('change', () => {
    if (preset.value) minutes.value = preset.value;
  });

  const feedback = el('p', {
    class: 'form-hint',
    attrs: { role: 'status', 'aria-live': 'polite' },
  });
  const save = el('button', { class: 'btn', attrs: { type: 'button' } }, [
    icon('check', 18),
    'Simpan Pengaturan',
  ]);

  const submit = async (): Promise<void> => {
    const value = Number(minutes.value);
    if (!Number.isInteger(value) || value < 1 || value > 1440) {
      feedback.textContent = 'Waktu pemulihan harus angka bulat antara 1 dan 1440 menit.';
      minutes.focus();
      return;
    }

    save.disabled = true;
    save.replaceChildren(el('span', { class: 'btn__spinner' }), 'Menyimpan…');
    feedback.textContent = '';
    try {
      const updated = await adminService.saveHeartSettings(value);
      showToast(`Waktu pemulihan Hearts disimpan: ${updated.regenerationMinutes} menit.`, 'success');
      onSaved(updated);
    } catch (error) {
      feedback.textContent = error instanceof Error ? error.message : 'Pengaturan Hearts gagal disimpan.';
      save.disabled = false;
      save.replaceChildren(icon('check', 18), 'Simpan Pengaturan');
      minutes.focus();
    }
  };

  save.addEventListener('click', () => void submit());

  return panel('Pengaturan Hearts', 'Atur durasi pemulihan otomatis satu Heart.', [
    el('div', { class: 'admin-metrics admin-metrics--compact' }, [
      el('div', { class: 'admin-mini' }, [
        el('span', { text: 'Maksimal Hearts' }),
        el('strong', { text: String(settings.maxHearts) }),
      ]),
      el('div', { class: 'admin-mini' }, [
        el('span', { text: 'Waktu pemulihan aktif' }),
        el('strong', { text: `${settings.regenerationMinutes} menit / Heart` }),
      ]),
      el('div', { class: 'admin-mini' }, [
        el('span', { text: 'Status sistem' }),
        el('strong', { text: settings.status === 'active' ? 'Aktif' : settings.status }),
      ]),
    ]),
    formGrid([
      field(
        'Pilihan durasi',
        preset,
        'Mengisi kolom manual. Kamu tetap bisa mengetik angka lain.',
      ),
      field(
        'Waktu pemulihan 1 Heart',
        minutes,
        'Satuan menit, 1–1440. Contoh: 15 berarti satu Heart pulih setiap 15 menit.',
      ),
    ]),
    el('p', {
      class: 'form-hint',
      text:
        'Perubahan hanya mengatur durasi. Pemulihan yang sedang berjalan melanjutkan sisa waktu dari timestamp terakhir, tanpa reset dan tanpa Heart tambahan.',
    }),
    feedback,
    el('div', { class: 'admin-panel__actions' }, [save]),
  ]);
}

function openExchangeRateEditor(
  rate: AdminExchangeRate | null,
  onDone: () => void,
): void {
  const isEdit = Boolean(rate);
  const diamonds = input('diamonds', rate?.diamonds ?? '', 'number', {
    min: '1',
    max: '1000000',
    required: true,
  });
  diamonds.disabled = isEdit;

  const content = el('div', {}, [
    formGrid([
      field(
        'Jumlah Diamond',
        diamonds,
        isEdit
          ? 'Jumlah Diamond adalah kunci nilai tukar dan tidak bisa diubah. Buat baris baru untuk nilai lain.'
          : 'Jumlah Diamond yang ditukar pemain.',
      ),
      field(
        'Koin diterima',
        input('coins', rate?.coins ?? '', 'number', { min: '1', max: '100000000', required: true }),
      ),
      field('Urutan', input('sortOrder', rate?.sortOrder ?? 0, 'number', { min: '0' })),
      checkbox('isActive', rate?.isActive ?? true, 'Tampilkan di halaman pemain'),
      field(
        'Alasan',
        input('reason', '', 'text', {
          minlength: '3',
          maxlength: '160',
          placeholder: 'Alasan perubahan',
        }),
        'Wajib untuk audit log.',
      ),
    ]),
  ]);

  openDialog({
    title: `${rate ? 'Edit' : 'Tambah'} Nilai Tukar Diamond`,
    subtitle: 'Nilai tukar dibaca langsung oleh RPC penukaran. Transaksi lama tidak berubah.',
    content,
    submitLabel: 'Simpan',
    onSubmit: async (form) => {
      const data = new FormData(form);
      const reason = valueOf(data, 'reason');
      if (reason.length < 3) throw new Error('Alasan minimal 3 karakter.');

      await adminService.saveDiamondExchangeRate(
        isEdit ? rate!.diamonds : numOf(data, 'diamonds'),
        numOf(data, 'coins'),
        boolOf(data, 'isActive'),
        numOf(data, 'sortOrder'),
        reason,
      );
      showToast('Nilai tukar Diamond tersimpan.', 'success');
      onDone();
    },
  });
}

function questDiamondTable(
  quests: Array<Record<string, unknown>>,
  onSaved: () => void,
): HTMLElement {
  const rows = quests.map((quest) => {
    const current =
      typeof quest.rewardDiamonds === 'number' ? quest.rewardDiamonds : 0;
    const control = input('rewardDiamonds', current, 'number', {
      min: '0',
      max: '10000',
    });
    const save = button('Simpan', 'check', () => {
      save.disabled = true;
      save.replaceChildren(el('span', { class: 'btn__spinner' }), 'Menyimpan…');
      void adminService
        .saveQuestDiamonds(
          String(quest.id),
          Number(control.value),
          'Ubah hadiah Diamond dari dashboard',
        )
        .then(() => {
          showToast(`Hadiah Diamond “${String(quest.title ?? 'Misi')}” disimpan.`, 'success');
          onSaved();
        })
        .catch((error: unknown) => {
          showToast(
            error instanceof Error ? error.message : 'Hadiah Diamond gagal disimpan.',
            'error',
          );
          save.disabled = false;
          save.replaceChildren(icon('check', 16), 'Simpan');
        });
    });

    return [
      String(quest.title ?? 'Misi'),
      String(quest.cadence ?? '—') === 'weekly' ? 'Mingguan' : 'Harian',
      `${formatNumber(typeof quest.rewardCoins === 'number' ? quest.rewardCoins : 0)} Koin`,
      control,
      save,
    ];
  });

  if (rows.length === 0) {
    return el('p', { class: 'form-hint', text: 'Belum ada misi pada katalog.' });
  }

  return table(['Misi', 'Jadwal', 'Hadiah Koin', 'Hadiah Diamond', 'Aksi'], rows);
}

async function diamondPanel(
  gamification: AdminGamification,
  refresh: () => void,
): Promise<HTMLElement> {
  try {
    const overview: AdminDiamondOverview = await adminService.getDiamondOverview(50);

    return el('div', {}, [
      el('div', { class: 'admin-metrics' }, [
        metric(
          'Diamond beredar',
          formatNumber(overview.stats.diamondsCirculating),
          'Total saldo Diamond pemain',
          'diamond',
        ),
        metric(
          'Koin beredar',
          formatNumber(overview.stats.coinsCirculating),
          'Total saldo Koin pemain',
          'coin',
        ),
        metric(
          'Diamond didapat',
          formatNumber(overview.stats.diamondsEarned),
          'Akumulasi hadiah masuk',
          'sparkles',
        ),
        metric(
          'Transaksi Diamond',
          formatNumber(overview.stats.transactionCount),
          'Seluruh baris ledger',
          'chart',
        ),
      ]),
      panel(
        'Nilai Tukar Diamond',
        'Nilai tukar aktif yang dipakai halaman Coin & Diamond.',
        [
          overview.exchangeRates.length === 0
            ? el('p', { class: 'form-hint', text: 'Belum ada nilai tukar aktif.' })
            : table(
                ['Diamond', 'Koin', 'Status', 'Urutan', 'Aksi'],
                overview.exchangeRates.map((rate) => [
                  formatNumber(rate.diamonds),
                  formatNumber(rate.coins),
                  badge(rate.isActive ? 'Aktif' : 'Nonaktif', rate.isActive ? 'ok' : 'muted'),
                  String(rate.sortOrder),
                  button('Edit', 'settings', () =>
                    openExchangeRateEditor(rate, refresh),
                  ),
                ]),
              ),
        ],
        [
          button('Tambah', 'plus', () => openExchangeRateEditor(null, refresh), 'primary'),
        ],
      ),
      panel(
        'Hadiah Diamond pada Misi',
        'Atur misi mana yang memberi Diamond. Hadiah Koin tetap seperti sebelumnya.',
        [questDiamondTable(gamification.quests, refresh)],
      ),
      panel(
        'Riwayat Transaksi Diamond',
        '50 transaksi terbaru dari seluruh pemain.',
        [
          overview.transactions.length === 0
            ? el('p', { class: 'form-hint', text: 'Belum ada transaksi Diamond.' })
            : table(
                ['Pemain', 'Jumlah', 'Sumber', 'Waktu'],
                overview.transactions.map((entry) => [
                  el('div', {}, [
                    el('strong', { text: entry.displayName || entry.username }),
                    el('span', { class: 'form-hint', text: `@${entry.username}` }),
                  ]),
                  `${entry.amount > 0 ? '+' : ''}${formatNumber(entry.amount)}`,
                  entry.source.replaceAll('_', ' '),
                  toLocalInput(entry.createdAt) || '—',
                ]),
              ),
        ],
      ),
    ]);
  } catch (error) {
    return errorState(
      error instanceof Error ? error.message : 'Data Diamond gagal dimuat.',
      refresh,
    );
  }
}

function itemDistributionPanel(
  items: Record<string, unknown>[],
  onDone: () => void,
): HTMLElement {
  const username = input('username', '', 'text', {
    required: true,
    placeholder: 'username pemain',
  });
  const item = select(
    'itemId',
    items
      .filter((entry) => !entry.archivedAt)
      .map((entry) => ({ value: String(entry.id ?? ''), label: String(entry.name ?? 'Item') })),
  );
  const quantity = input('quantity', 1, 'number', { min: '1', max: '99' });
  const reason = input('reason', 'Penyesuaian item oleh admin', 'text', {
    minlength: '3',
    maxlength: '160',
  });
  const feedback = el('p', {
    class: 'form-hint',
    attrs: { role: 'status', 'aria-live': 'polite' },
  });

  const submit = async (direction: 1 | -1): Promise<void> => {
    const amount = Number(quantity.value);
    if (!username.value.trim()) {
      feedback.textContent = 'Isi username pemain tujuan.';
      username.focus();
      return;
    }
    if (!item.value) {
      feedback.textContent = 'Pilih item yang akan diberikan.';
      return;
    }
    if (!Number.isInteger(amount) || amount < 1 || amount > 99) {
      feedback.textContent = 'Jumlah harus angka bulat 1–99.';
      quantity.focus();
      return;
    }
    feedback.textContent = direction > 0 ? 'Menambahkan item…' : 'Mengurangi item…';
    try {
      const result = await adminService.distributeItem(
        username.value.trim(),
        item.value,
        amount * direction,
        reason.value.trim() || 'Penyesuaian item oleh admin',
      );
      feedback.textContent = `Selesai. Sisa ${String(result.quantity ?? 0)} item pada ${
        String(result.username ?? username.value.trim())
      }.`;
      showToast('Distribusi item tersimpan.', 'success');
      onDone();
    } catch (error) {
      feedback.textContent = error instanceof Error ? error.message : 'Distribusi item gagal.';
    }
  };

  return panel(
    'Distribusi Item',
    'Beri atau kurangi item pada tas pemain. Semua perubahan masuk ke inventori dan audit log.',
    [
      formGrid([
        field('Username pemain', username, 'Username unik pemain, bukan nama tampilan.'),
        field('Item', item),
        field('Jumlah', quantity),
        field('Alasan', reason, 'Wajib untuk audit log.'),
      ]),
      feedback,
      el('div', { class: 'admin-panel__actions' }, [
        button('Beri Item', 'plus', () => void submit(1), 'primary'),
        button('Kurangi', 'trash', () => void submit(-1), 'danger'),
      ]),
    ],
  );
}

function catalogTable(
  config: CatalogConfig,
  items: Record<string, unknown>[],
  onDone: () => void,
  shopItems: Record<string, unknown>[] = [],
): HTMLElement {
  if (items.length === 0) return el('p', { class: 'form-hint', text: 'Belum ada data pada katalog ini.' });
  return table(
    [...config.columns.map((column) => column.label), 'Aksi'],
    items.map((item) => [
      ...config.columns.map((column) => {
        const value = item[column.key];
        if (column.key === 'isActive' || column.key === 'isShopVisible' || column.key === 'isEventReward') {
          return badge(text(value), value ? 'ok' : 'muted');
        }
        if (column.key === 'icon') {
          const iconValue = String(value || 'bag');
          return el('span', {
            class: 'admin-item-icon',
            html: art[iconValue] ?? art.bag ?? '',
            attrs: { title: iconValue },
          });
        }
        if (column.key === 'accent') {
          return el('span', { class: 'admin-color' }, [
            el('span', { class: 'admin-color__dot', attrs: { style: `background:${String(value ?? '#ccc')}` } }),
            String(value ?? ''),
          ]);
        }
        return column.render ? column.render(value, item) : text(value);
      }),
      ...(config.kind === 'shop_item'
        ? [
            button('Edit', 'settings', () => openShopItemEditor(item, onDone)),
            ...(item.isActive
              ? [
                  button(
                    'Nonaktifkan',
                    'trash',
                    () => {
                      void adminService
                        .saveItem(
                          { ...item, isActive: false, isShopVisible: false } as Json,
                          'Item dinonaktifkan dari katalog',
                        )
                        .then(() => {
                          showToast('Item dinonaktifkan. Riwayat inventori tetap aman.', 'success');
                          onDone();
                        })
                        .catch((error: unknown) => {
                          showToast(
                            error instanceof Error ? error.message : 'Item gagal dinonaktifkan.',
                            'error',
                          );
                        });
                    },
                    'danger',
                  ),
                ]
              : []),
          ]
        : [
            button('Edit', 'settings', () =>
              openCatalogEditor(
                config,
                item,
                onDone,
                config.kind === 'event' ? shopItems : [],
              ),
            ),
          ]),
    ]),
  );
}

export async function renderGamification(ctx: AdminSectionContext): Promise<void> {
  ctx.root.replaceChildren(loading('Memuat katalog gamifikasi…'));
  try {
    const data = await adminService.getGamification();
    const itemCatalog = await adminService.getItems().catch(() => ({ items: [], events: [] }));
    data.shopItems = itemCatalog.items;
    const rewardByEvent = new Map(
      itemCatalog.events.map((entry) => [String(entry.id ?? ''), entry]),
    );
    data.events = data.events.map((entry) => ({
      ...entry,
      ...(rewardByEvent.get(String(entry.id ?? '')) ?? {}),
    }));
    const slot = el('div', {});
    const tabs = el('div', { class: 'admin-tabs' });
    let active = CONFIGS.find((candidate) => candidate.kind === lastCatalogKind)?.kind ?? CONFIGS[0]!.kind;

    const refreshDiamond = () => {
      slot.replaceChildren(loading('Memuat data Diamond…'));
      void diamondPanel(data, refreshDiamond).then((element) => {
        if (active === 'diamond') slot.replaceChildren(element);
      });
    };

    const paint = () => {
      for (const buttonElement of tabs.querySelectorAll('button')) {
        buttonElement.classList.toggle('is-active', buttonElement.dataset.kind === active);
      }
      if (active === 'hearts') {
        slot.replaceChildren(
          heartSettingsPanel(data.heartSettings, (updated) => {
            data.heartSettings = updated;
            paint();
          }),
        );
        return;
      }
      if (active === 'diamond') {
        refreshDiamond();
        return;
      }
      const config = CONFIGS.find((candidate) => candidate.kind === active) ?? CONFIGS[0]!;
      lastCatalogKind = config.kind;
      const items = (data[`${config.kind === 'shop_item' ? 'shopItems' : config.kind === 'player_level' ? 'playerLevels' : config.kind === 'streak_milestone' ? 'streakMilestones' : config.kind === 'league_tier' ? 'leagueTiers' : `${config.kind}s`}` as keyof AdminGamification] ?? []) as unknown;
      const rows = Array.isArray(items) ? (items as Record<string, unknown>[]) : [];
      slot.replaceChildren(
        panel(config.label, 'Katalog yang dibaca langsung oleh mesin game.', [
          catalogTable(config, rows, () => void renderGamification(ctx), data.shopItems),
        ], [
          button('Tambah', 'plus', () =>
            config.kind === 'shop_item'
              ? openShopItemEditor(null, () => void renderGamification(ctx))
              : openCatalogEditor(
                  config,
                  null,
                  () => void renderGamification(ctx),
                  data.shopItems,
                ),
          'primary'),
        ]),
        ...(config.kind === 'shop_item'
          ? [itemDistributionPanel(rows, () => void renderGamification(ctx))]
          : []),
      );
    };

    for (const config of CONFIGS) {
      tabs.append(
        el('button', {
          class: 'admin-tab',
          attrs: { type: 'button' },
          dataset: { kind: config.kind },
          text: config.label,
          events: {
            click: () => {
              active = config.kind;
              paint();
            },
          },
        }),
      );
    }
    tabs.append(
      el('button', {
        class: 'admin-tab',
        attrs: { type: 'button' },
        dataset: { kind: 'hearts' },
        text: 'Pengaturan Hearts',
        events: {
          click: () => {
            active = 'hearts';
            paint();
          },
        },
      }),
      el('button', {
        class: 'admin-tab',
        attrs: { type: 'button' },
        dataset: { kind: 'diamond' },
        text: 'Diamond',
        events: {
          click: () => {
            active = 'diamond';
            paint();
          },
        },
      }),
    );

    ctx.root.replaceChildren(tabs, slot);
    paint();
  } catch (error) {
    ctx.root.replaceChildren(errorState(error instanceof Error ? error.message : 'Gamifikasi gagal dimuat.', () => void renderGamification(ctx)));
  }
}
