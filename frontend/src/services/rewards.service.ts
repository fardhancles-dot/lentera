import { rewardsRepository } from '../repositories/rewards.repository';
import type {
  Achievement,
  AchievementBoard,
  AchievementMetric,
  HeartShieldStatus,
  HintContext,
  HintReveal,
  Inventory,
  InventoryItem,
  PurchaseOutcome,
  QuickItems,
  QuickItem,
  QuickSlot,
  Quest,
  RewardNodeClaim,
  QuestBoard,
  QuestCadence,
  QuestClaim,
  QuestMetric,
  ShopCatalog,
  ShopCategory,
  ShopCurrency,
  ShopItem,
  ShopItemKind,
  ShopRarity,
  UseItemOutcome,
} from '../types/rewards';

const ERROR_MESSAGES: Record<string, string> = {
  not_authenticated: 'Sesi kamu sudah berakhir. Masuk kembali untuk melanjutkan.',
  quest_not_found: 'Misi ini tidak tersedia lagi.',
  quest_not_complete: 'Misi belum selesai. Selesaikan targetnya terlebih dahulu.',
  shop_item_not_found: 'Item ini tidak tersedia di toko.',
  inventory_full: 'Stok item ini sudah penuh. Gunakan atau habiskan dulu.',
  inventory_item_not_owned: 'Item ini tidak ada di tasmu.',
  inventory_item_unsupported: 'Item ini belum bisa digunakan.',
  not_enough_coins: 'Koin kamu belum cukup untuk membeli item ini.',
  not_enough_diamonds: 'Diamond kamu belum cukup untuk membeli item ini.',
  quick_item_not_equipped: 'Pasang item ini ke slot bantuan terlebih dahulu.',
  quick_slot_invalid: 'Slot item tidak valid.',
  hint_context_invalid: 'Soal ini tidak sedang aktif di permainan.',
  hint_unavailable: 'Bantuan jawaban belum tersedia untuk soal ini.',
  heart_shield_unavailable: 'Heart Shield hanya bisa diaktifkan pada lesson yang memakai Hearts.',
  heart_shield_already_active: 'Heart Shield lain sedang aktif di sesi ini.',
  item_not_found: 'Item ini tidak tersedia.',
  effect_type_unsupported: 'Efek item ini belum didukung.',
  hearts_full: 'Hearts kamu sudah penuh. Ramuan tidak perlu dipakai.',
  freeze_limit: 'Perisai Streak sudah maksimal dua. Gunakan salah satu dulu.',
  reward_not_found: 'Hadiah level ini tidak ditemukan atau sudah tidak aktif.',
  reward_locked: 'Selesaikan semua lesson di level ini sebelum mengambil hadiah.',
};

function messageFor(error: unknown): Error {
  const raw = error instanceof Error ? error.message : 'Data hadiah gagal dimuat.';
  const key = Object.keys(ERROR_MESSAGES).find((candidate) => raw.includes(candidate));
  return new Error(key ? ERROR_MESSAGES[key]! : raw);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asRarity(value: unknown): InventoryItem['rarity'] {
  return value === 'rare' || value === 'legendary' ? value : 'common';
}

function asNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function asCadence(value: unknown): QuestCadence {
  return value === 'weekly' ? 'weekly' : 'daily';
}

function asQuestMetric(value: unknown): QuestMetric {
  return value === 'lesson' || value === 'practice' ? value : 'xp';
}

function asAchievementMetric(value: unknown): AchievementMetric {
  if (value === 'lesson' || value === 'practice' || value === 'streak' || value === 'level') {
    return value;
  }
  return 'xp';
}

function asItemKind(value: unknown): ShopItemKind {
  if (
    value === 'streak_freeze' ||
    value === 'hint_reveal' ||
    value === 'heart_shield'
  ) {
    return value;
  }
  return 'heart_potion';
}

function asCategory(value: unknown): ShopCategory {
  return value === 'skin' || value === 'frame' || value === 'special' ? value : 'support';
}

function asCurrency(value: unknown): ShopCurrency {
  return value === 'diamonds' ? 'diamonds' : 'coins';
}

function asEffectType(value: unknown): InventoryItem['effectType'] {
  return value === 'hint_reveal_answer' || value === 'shield_wrong_answer'
    ? value
    : null;
}

function asShopRarity(value: unknown): ShopRarity {
  return asRarity(value);
}

function parseQuest(value: unknown): Quest {
  const record = asRecord(value);
  const target = Math.max(1, asNumber(record.target, 1));

  return {
    id: asString(record.id),
    code: asString(record.code),
    cadence: asCadence(record.cadence),
    metric: asQuestMetric(record.metric),
    target,
    rewardCoins: Math.max(0, asNumber(record.rewardCoins)),
    rewardDiamonds: Math.max(0, asNumber(record.rewardDiamonds)),
    title: asString(record.title, 'Misi'),
    description: asString(record.description),
    icon: asString(record.icon, 'target'),
    periodStart: asString(record.periodStart),
    periodEnd: asString(record.periodEnd),
    progress: Math.max(0, asNumber(record.progress)),
    claimedAt: asNullableString(record.claimedAt),
    canClaim: asBoolean(record.canClaim),
  };
}

export function parseQuestBoard(value: unknown): QuestBoard {
  const record = asRecord(value);

  return {
    today: asString(record.today),
    timezone: asString(record.timezone, 'Asia/Jakarta'),
    quests: Array.isArray(record.quests)
      ? record.quests.map(parseQuest).filter((quest) => Boolean(quest.id))
      : [],
  };
}

function parseAchievement(value: unknown): Achievement {
  const record = asRecord(value);
  const target = Math.max(1, asNumber(record.target, 1));

  return {
    id: asString(record.id),
    code: asString(record.code),
    title: asString(record.title, 'Pencapaian'),
    description: asString(record.description),
    metric: asAchievementMetric(record.metric),
    target,
    progress: clamp(asNumber(record.progress), 0, target),
    icon: asString(record.icon, 'trophy'),
    unlockedAt: asNullableString(record.unlockedAt),
  };
}

export function parseAchievementBoard(value: unknown): AchievementBoard {
  const record = asRecord(value);
  const achievements = Array.isArray(record.achievements)
    ? record.achievements.map(parseAchievement).filter((item) => Boolean(item.id))
    : [];

  return {
    unlockedCount: Math.max(0, asNumber(record.unlockedCount)),
    total: Math.max(achievements.length, asNumber(record.total)),
    achievements,
  };
}

function parseShopItem(value: unknown): ShopItem {
  const record = asRecord(value);
  const maxStack = Math.max(1, asNumber(record.maxStack, 1));

  return {
    id: asString(record.id),
    slug: asString(record.slug),
    name: asString(record.name, 'Item'),
    description: asString(record.description),
    kind: asItemKind(record.kind),
    category: asCategory(record.category),
    effectType: asEffectType(record.effectType),
    priceCoins: Math.max(0, asNumber(record.priceCoins)),
    priceDiamonds: Math.max(0, asNumber(record.priceDiamonds)),
    currency: asCurrency(record.currency),
    maxStack,
    owned: clamp(asNumber(record.owned), 0, maxStack),
    canBuy: asBoolean(record.canBuy),
    icon: asString(record.icon, 'bag'),
    rarity: asShopRarity(record.rarity),
    imageUrl: asNullableString(record.imageUrl),
  };
}

export function parseShopCatalog(value: unknown): ShopCatalog {
  const record = asRecord(value);

  return {
    coins: Math.max(0, asNumber(record.coins)),
    diamonds: Math.max(0, asNumber(record.diamonds)),
    items: Array.isArray(record.items)
      ? record.items.map(parseShopItem).filter((item) => Boolean(item.id))
      : [],
  };
}

function parseInventoryItem(value: unknown): InventoryItem {
  const record = asRecord(value);

  return {
    id: asString(record.id),
    slug: asString(record.slug),
    name: asString(record.name, 'Item'),
    description: asString(record.description),
    kind: asItemKind(record.kind),
    category: asCategory(record.category),
    effectType: asEffectType(record.effectType),
    quantity: Math.max(0, asNumber(record.quantity)),
    maxStack: Math.max(1, asNumber(record.maxStack, 1)),
    icon: asString(record.icon, 'bag'),
    rarity: asRarity(record.rarity),
    imageUrl: asNullableString(record.imageUrl),
    slot: typeof record.slot === 'number' ? record.slot : null,
  };
}

export function parseInventory(value: unknown): Inventory {
  const record = asRecord(value);

  return {
    coins: Math.max(0, asNumber(record.coins)),
    diamonds: Math.max(0, asNumber(record.diamonds)),
    streakFreezes: Math.min(2, Math.max(0, asNumber(record.streakFreezes))),
    items: Array.isArray(record.items)
      ? record.items.map(parseInventoryItem).filter((item) => Boolean(item.id))
      : [],
  };
}

export function parseQuestClaim(value: unknown): QuestClaim {
  const record = asRecord(value);

  return {
    alreadyClaimed: asBoolean(record.alreadyClaimed),
    questId: asString(record.questId),
    coinsAwarded: Math.max(0, asNumber(record.coinsAwarded)),
    diamondsAwarded: Math.max(0, asNumber(record.diamondsAwarded)),
    coinBalance: Math.max(0, asNumber(record.coinBalance)),
    diamondBalance: Math.max(0, asNumber(record.diamondBalance)),
    claimedAt: asNullableString(record.claimedAt),
  };
}

export function parsePurchase(value: unknown): PurchaseOutcome {
  const record = asRecord(value);

  return {
    itemId: asString(record.itemId),
    slug: asString(record.slug),
    quantity: Math.max(0, asNumber(record.quantity)),
    priceCoins: Math.max(0, asNumber(record.priceCoins)),
    priceDiamonds: Math.max(0, asNumber(record.priceDiamonds)),
    currency: asCurrency(record.currency),
    coinBalance: Math.max(0, asNumber(record.coinBalance)),
    diamondBalance: Math.max(0, asNumber(record.diamondBalance)),
  };
}

export function parseRewardNodeClaim(value: unknown): RewardNodeClaim {
  const record = asRecord(value);

  return {
    nodeId: asString(record.nodeId),
    alreadyClaimed: asBoolean(record.alreadyClaimed),
    coinsAwarded: Math.max(0, asNumber(record.coinsAwarded)),
    xpAwarded: Math.max(0, asNumber(record.xpAwarded)),
    coinBalance: Math.max(0, asNumber(record.coinBalance)),
    totalXp: Math.max(0, asNumber(record.totalXp)),
    claimedAt: asNullableString(record.claimedAt),
  };
}

export function parseUseItem(value: unknown): UseItemOutcome {
  const record = asRecord(value);
  const hearts = record.hearts ? asRecord(record.hearts) : null;
  const effect = record.effect === 'freeze' ? 'freeze' : 'hearts';

  return {
    kind: asItemKind(record.kind),
    effect,
    quantity: Math.max(0, asNumber(record.quantity)),
    restored: Math.max(0, asNumber(record.restored)),
    hearts: hearts
      ? {
          current: Math.max(0, asNumber(hearts.current)),
          max: Math.max(1, asNumber(hearts.max, 5)),
        }
      : null,
    freezes: Math.min(2, Math.max(0, asNumber(record.freezes))),
  };
}

function parseQuickItem(value: unknown): QuickItem {
  const record = asRecord(value);

  return {
    id: asString(record.id),
    slug: asString(record.slug),
    name: asString(record.name, 'Item'),
    description: asString(record.description),
    kind: asItemKind(record.kind),
    effectType: asEffectType(record.effectType),
    icon: asString(record.icon, 'bag'),
    rarity: asRarity(record.rarity),
    imageUrl: asNullableString(record.imageUrl),
    quantity: Math.max(0, asNumber(record.quantity)),
  };
}

export function parseQuickItems(value: unknown): QuickItems {
  const record = asRecord(value);
  const slots: QuickSlot[] = Array.isArray(record.slots)
    ? record.slots.map((entry) => {
        const row = asRecord(entry);
        const item = row.item ? parseQuickItem(row.item) : null;
        return {
          slot: clamp(asNumber(row.slot, 1), 1, 4),
          item: item && item.id && item.quantity > 0 ? item : null,
        };
      })
    : [];

  for (let slot = 1; slot <= 4; slot += 1) {
    if (!slots.some((entry) => entry.slot === slot)) slots.push({ slot, item: null });
  }

  return { slots: slots.sort((a, b) => a.slot - b.slot) };
}

export function parseHeartShield(value: unknown): HeartShieldStatus {
  const record = asRecord(value);
  return {
    active: asBoolean(record.active, Boolean(record.activationId)),
    activationId: asNullableString(record.activationId),
    itemId: asNullableString(record.itemId),
    itemName: asString(record.itemName, 'Heart Shield'),
    quantity: Math.max(0, asNumber(record.quantity)),
    slot: typeof record.slot === 'number' ? record.slot : null,
    alreadyActive: asBoolean(record.alreadyActive),
  };
}

export function parseHintReveal(value: unknown): HintReveal {
  const record = asRecord(value);

  return {
    itemId: asString(record.itemId),
    quantity: Math.max(0, asNumber(record.quantity)),
    slot: typeof record.slot === 'number' ? record.slot : null,
    alreadyRevealed: asBoolean(record.alreadyRevealed),
    answerText: asString(record.answerText),
    optionId: asNullableString(record.optionId),
    pairs: Array.isArray(record.pairs)
      ? record.pairs.map((entry) => {
          const pair = asRecord(entry);
          return {
            leftId: asString(pair.leftId),
            left: asString(pair.left),
            rightId: asString(pair.rightId),
            right: asString(pair.right),
          };
        })
      : [],
    questionType: asString(record.questionType),
  };
}

export const rewardsService = {
  async loadQuests(): Promise<QuestBoard> {
    try {
      return parseQuestBoard(await rewardsRepository.fetchQuests());
    } catch (error) {
      throw messageFor(error);
    }
  },

  async claimQuest(questId: string): Promise<QuestClaim> {
    try {
      return parseQuestClaim(await rewardsRepository.claimQuest(questId));
    } catch (error) {
      throw messageFor(error);
    }
  },

  async loadAchievements(): Promise<AchievementBoard> {
    try {
      return parseAchievementBoard(await rewardsRepository.fetchAchievements());
    } catch (error) {
      throw messageFor(error);
    }
  },

  async loadQuickItems(): Promise<QuickItems> {
    try {
      return parseQuickItems(await rewardsRepository.fetchQuickItems());
    } catch (error) {
      throw messageFor(error);
    }
  },

  async setQuickItem(slot: number, itemId: string): Promise<QuickItems> {
    try {
      return parseQuickItems(await rewardsRepository.setQuickItem(slot, itemId));
    } catch (error) {
      throw messageFor(error);
    }
  },

  async clearQuickItem(slot: number): Promise<QuickItems> {
    try {
      return parseQuickItems(await rewardsRepository.clearQuickItem(slot));
    } catch (error) {
      throw messageFor(error);
    }
  },

  async useHint(itemId: string, context: HintContext, questionId: string): Promise<HintReveal> {
    try {
      return parseHintReveal(
        await rewardsRepository.useHintItem(itemId, context.type, context.id, questionId),
      );
    } catch (error) {
      throw messageFor(error);
    }
  },

  async activateHeartShield(
    itemId: string,
    attemptId: string,
    questionId: string,
  ): Promise<HeartShieldStatus> {
    try {
      return parseHeartShield(
        await rewardsRepository.activateHeartShield(itemId, attemptId, questionId),
      );
    } catch (error) {
      throw messageFor(error);
    }
  },

  async loadHeartShield(attemptId: string): Promise<HeartShieldStatus> {
    try {
      return parseHeartShield(await rewardsRepository.fetchHeartShieldStatus(attemptId));
    } catch (error) {
      throw messageFor(error);
    }
  },

  async cancelHeartShield(activationId: string): Promise<boolean> {
    try {
      const payload = asRecord(await rewardsRepository.cancelHeartShield(activationId));
      return asBoolean(payload.cancelled);
    } catch (error) {
      throw messageFor(error);
    }
  },

  async loadShop(): Promise<ShopCatalog> {
    try {
      return parseShopCatalog(await rewardsRepository.fetchShop());
    } catch (error) {
      throw messageFor(error);
    }
  },

  async purchase(itemId: string): Promise<PurchaseOutcome> {
    try {
      return parsePurchase(await rewardsRepository.purchaseItem(itemId));
    } catch (error) {
      throw messageFor(error);
    }
  },

  async loadInventory(): Promise<Inventory> {
    try {
      return parseInventory(await rewardsRepository.fetchInventory());
    } catch (error) {
      throw messageFor(error);
    }
  },

  async useItem(itemId: string): Promise<UseItemOutcome> {
    try {
      return parseUseItem(await rewardsRepository.useItem(itemId));
    } catch (error) {
      throw messageFor(error);
    }
  },

  async claimRewardNode(nodeId: string): Promise<RewardNodeClaim> {
    try {
      return parseRewardNodeClaim(await rewardsRepository.claimRewardNode(nodeId));
    } catch (error) {
      throw messageFor(error);
    }
  },
};
