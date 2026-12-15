export type QuestCadence = 'daily' | 'weekly';
export type QuestMetric = 'xp' | 'lesson' | 'practice';
export type AchievementMetric = 'xp' | 'lesson' | 'practice' | 'streak' | 'level';
export type ShopItemKind = 'heart_potion' | 'streak_freeze' | 'hint_reveal' | 'heart_shield';
export type ShopRarity = 'common' | 'rare' | 'legendary';
export type ShopCategory = 'support' | 'skin' | 'frame' | 'special';
export type ShopCurrency = 'coins' | 'diamonds';
export type ItemEffectType = 'hint_reveal_answer' | 'shield_wrong_answer' | null;

export interface Quest {
  id: string;
  code: string;
  cadence: QuestCadence;
  metric: QuestMetric;
  target: number;
  rewardCoins: number;
  rewardDiamonds: number;
  title: string;
  description: string;
  icon: string;
  periodStart: string;
  periodEnd: string;
  progress: number;
  claimedAt: string | null;
  canClaim: boolean;
}

export interface QuestBoard {
  today: string;
  timezone: string;
  quests: Quest[];
}

export interface Achievement {
  id: string;
  code: string;
  title: string;
  description: string;
  metric: AchievementMetric;
  target: number;
  progress: number;
  icon: string;
  unlockedAt: string | null;
}

export interface AchievementBoard {
  unlockedCount: number;
  total: number;
  achievements: Achievement[];
}

export interface ShopItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  kind: ShopItemKind;
  category: ShopCategory;
  effectType: ItemEffectType;
  priceCoins: number;
  priceDiamonds: number;
  currency: ShopCurrency;
  maxStack: number;
  owned: number;
  canBuy: boolean;
  icon: string;
  rarity: ShopRarity;
  imageUrl: string | null;
}

export interface ShopCatalog {
  coins: number;
  diamonds: number;
  items: ShopItem[];
}

export interface InventoryItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  kind: ShopItemKind;
  category: ShopCategory;
  effectType: ItemEffectType;
  quantity: number;
  maxStack: number;
  icon: string;
  rarity: ShopRarity;
  imageUrl: string | null;
  slot: number | null;
}

export interface Inventory {
  coins: number;
  diamonds: number;
  streakFreezes: number;
  items: InventoryItem[];
}

export interface QuestClaim {
  alreadyClaimed: boolean;
  questId: string;
  coinsAwarded: number;
  diamondsAwarded: number;
  coinBalance: number;
  diamondBalance: number;
  claimedAt: string | null;
}

export interface PurchaseOutcome {
  itemId: string;
  slug: string;
  quantity: number;
  priceCoins: number;
  priceDiamonds: number;
  currency: ShopCurrency;
  coinBalance: number;
  diamondBalance: number;
}

export interface UseItemOutcome {
  kind: ShopItemKind;
  effect: 'hearts' | 'freeze';
  quantity: number;
  restored: number;
  hearts: { current: number; max: number } | null;
  freezes: number;
}

export interface RewardNodeClaim {
  nodeId: string;
  alreadyClaimed: boolean;
  coinsAwarded: number;
  xpAwarded: number;
  coinBalance: number;
  totalXp: number;
  claimedAt: string | null;
}

export interface QuickItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  kind: ShopItemKind;
  effectType: ItemEffectType;
  icon: string;
  rarity: ShopRarity;
  imageUrl: string | null;
  quantity: number;
}

export interface QuickSlot {
  slot: number;
  item: QuickItem | null;
}

export interface QuickItems {
  slots: QuickSlot[];
}

export interface HintPair {
  leftId: string;
  left: string;
  rightId: string;
  right: string;
}

export interface HintReveal {
  itemId: string;
  quantity: number;
  slot: number | null;
  alreadyRevealed: boolean;
  answerText: string;
  optionId: string | null;
  pairs: HintPair[];
  questionType: string;
}

export interface HintContext {
  type: 'lesson' | 'practice';
  id: string;
}

export interface HeartShieldStatus {
  active: boolean;
  activationId: string | null;
  itemId: string | null;
  itemName: string;
  quantity: number;
  slot: number | null;
  alreadyActive: boolean;
}
