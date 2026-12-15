import { apiClient, type QueryValue } from '../services/api/client';
import type { AppRole, Json } from '../types/database';

const MEDIA_BUCKET = 'content-media';

function uploadToContentMedia(
  path: string,
  file: File,
  options: { upsert?: boolean } = {},
): Promise<{ path: string; url: string }> {
  const query: Record<string, QueryValue> = { path };
  if (options.upsert) query.upsert = true;
  return apiClient.upload<{ path: string; url: string }>(
    `/storage/${MEDIA_BUCKET}`,
    file,
    { query },
  );
}

/**
 * Admin hanya berbicara dengan API. Setiap endpoint diteruskan ke RPC
 * security-definer yang memeriksa permission staf di database.
 */
export const adminRepository = {
  getContext: () => apiClient.get<Json>('/admin/context'),
  getOverview: () => apiClient.get<Json>('/admin/overview'),
  getAnalytics: (days: number) => apiClient.get<Json>('/admin/analytics', { days }),

  listUsers: (search: string, role: string, page: number, pageSize: number) =>
    apiClient.get<Json>('/admin/users', { search, role, page, pageSize }),
  getUserDetail: (userId: string) =>
    apiClient.get<Json>(`/admin/users/${encodeURIComponent(userId)}`),
  setUserRole: (userId: string, role: AppRole, reason: string) =>
    apiClient.patch<Json>(`/admin/users/${encodeURIComponent(userId)}/role`, { role, reason }),

  getCurriculum: () => apiClient.get<Json>('/admin/curriculum'),
  listSubjectCategories: () => apiClient.get<Json>('/admin/subject-categories'),
  setSubjectCategory: (subjectId: string, category: string, reason: string) =>
    apiClient.patch<Json>(`/admin/subjects/${encodeURIComponent(subjectId)}/category`, {
      category,
      reason,
    }),
  saveSubject: (payload: Json, reason: string) =>
    apiClient.put<Json>('/admin/subjects', { payload, reason }),
  saveCourse: (payload: Json, reason: string) =>
    apiClient.put<Json>('/admin/courses', { payload, reason }),
  saveLevel: (payload: Json, reason: string) =>
    apiClient.put<Json>('/admin/levels', { payload, reason }),
  saveUnit: (payload: Json, reason: string) =>
    apiClient.put<Json>('/admin/units', { payload, reason }),
  saveLesson: (payload: Json, reason: string) =>
    apiClient.put<Json>('/admin/lessons', { payload, reason }),
  saveNode: (payload: Json, reason: string) =>
    apiClient.put<Json>('/admin/nodes', { payload, reason }),
  listSections: (subjectId: string | null) =>
    apiClient.get<Json>('/admin/sections', { subjectId }),
  saveSection: (payload: Json, reason: string) =>
    apiClient.put<Json>('/admin/sections', { payload, reason }),
  deleteSection: (sectionId: string, reason: string) =>
    apiClient.delete<Json>(`/admin/sections/${encodeURIComponent(sectionId)}`, { reason }),
  reorder: (entity: string, ids: string[], reason: string) =>
    apiClient.post<Json>('/admin/reorder', { entity, ids, reason }),

  listQuestions: (
    lessonId: string | null,
    subjectId: string | null,
    type: string,
    search: string,
    status: string,
    page: number,
    pageSize: number,
  ) =>
    apiClient.get<Json>('/admin/questions', {
      lessonId,
      subjectId,
      type,
      search,
      status,
      page,
      pageSize,
    }),
  getQuestion: (questionId: string) =>
    apiClient.get<Json>(`/admin/questions/${encodeURIComponent(questionId)}`),
  saveQuestion: (payload: Json, reason: string) =>
    apiClient.put<Json>('/admin/questions', { payload, reason }),
  createQuestionLevel: (payload: Json, reason: string) =>
    apiClient.post<Json>('/admin/questions/levels', { payload, reason }),
  setQuestionActive: (questionId: string, active: boolean, reason: string) =>
    apiClient.patch<Json>(`/admin/questions/${encodeURIComponent(questionId)}/active`, {
      active,
      reason,
    }),
  deleteQuestions: (questionIds: string[], reason: string) =>
    apiClient.request<Json>('/admin/questions', {
      method: 'DELETE',
      body: { questionIds, reason },
    }),

  getSiteSettings: () => apiClient.get<Json>('/admin/site-settings'),
  saveSiteSettings: (payload: Json, reason: string) =>
    apiClient.put<Json>('/admin/site-settings', { payload, reason }),
  listPages: () => apiClient.get<Json>('/admin/pages'),
  getPage: (pageId: string) => apiClient.get<Json>(`/admin/pages/${encodeURIComponent(pageId)}`),
  savePage: (payload: Json, reason: string) =>
    apiClient.put<Json>('/admin/pages', { payload, reason }),
  listAnnouncements: () => apiClient.get<Json>('/admin/announcements'),
  saveAnnouncement: (payload: Json, reason: string) =>
    apiClient.put<Json>('/admin/announcements', { payload, reason }),
  estimateAudience: (audience: string) =>
    apiClient.post<Json>('/admin/audience/estimate', { audience }),
  sendNotification: (
    title: string,
    body: string,
    link: string,
    audience: string,
    reason: string,
  ) => apiClient.post<Json>('/admin/notifications', { title, body, link, audience, reason }),

  listMedia: (search: string, kind: string, page: number, pageSize: number) =>
    apiClient.get<Json>('/admin/media', { search, kind, page, pageSize }),
  archiveMedia: (mediaId: string, reason: string) =>
    apiClient.post<Json>(`/admin/media/${encodeURIComponent(mediaId)}/archive`, { reason }),
  deleteMedia: (mediaIds: string[], reason: string) =>
    apiClient.request<Json>('/admin/media', {
      method: 'DELETE',
      body: { mediaIds, reason },
    }),

  async removeMediaFiles(paths: string[]): Promise<void> {
    for (let index = 0; index < paths.length; index += 50) {
      await apiClient.delete<{ ok: boolean }>(`/storage/${MEDIA_BUCKET}`, {
        path: paths.slice(index, index + 50),
      });
    }
  },

  listBackgroundMusic: () => apiClient.get<Json>('/admin/music'),
  setBackgroundMusicActive: (id: string, active: boolean, reason: string) =>
    apiClient.patch<Json>(`/admin/music/${encodeURIComponent(id)}/active`, { active, reason }),
  setPrimaryBackgroundMusic: (id: string, reason: string) =>
    apiClient.post<Json>(`/admin/music/${encodeURIComponent(id)}/primary`, { reason }),
  deleteBackgroundMusic: (id: string, reason: string) =>
    apiClient.delete<Json>(`/admin/music/${encodeURIComponent(id)}`, { reason }),

  /** File musik memakai bucket content-media yang sudah ada, di folder music/. */
  async uploadBackgroundMusic(file: File, title: string): Promise<Json> {
    const rawMime = file.type.toLowerCase();
    const extension = file.name.toLowerCase().split('.').pop() ?? '';
    const mime =
      rawMime === 'audio/mpeg' || rawMime === 'audio/ogg' || rawMime === 'audio/wav' || rawMime === 'audio/x-wav'
        ? rawMime
        : extension === 'mp3'
          ? 'audio/mpeg'
          : extension === 'ogg'
            ? 'audio/ogg'
            : extension === 'wav'
              ? 'audio/wav'
              : '';
    if (!mime) throw new Error('Format musik harus MP3, OGG, atau WAV.');
    if (!Number.isFinite(file.size) || file.size <= 0) {
      throw new Error('File musik tidak valid.');
    }
    if (file.size > 20 * 1024 * 1024) {
      throw new Error('Ukuran musik maksimal 20 MB.');
    }
    const cleanTitle = title.trim();
    if (cleanTitle.length < 1 || cleanTitle.length > 120) {
      throw new Error('Judul musik harus 1–120 karakter.');
    }

    const safeName = file.name.toLowerCase().replace(/[^a-z0-9._-]/g, '-');
    const path = `music/${crypto.randomUUID()}-${safeName}`;
    const uploaded = await uploadToContentMedia(path, new File([file], file.name, { type: mime }));

    try {
      return await apiClient.post<Json>('/admin/music', {
        title: cleanTitle,
        storagePath: uploaded.path,
        url: uploaded.url,
        mimeType: mime,
        sizeBytes: file.size,
      });
    } catch (uploadError) {
      // Jangan tinggalkan file yatim bila validasi metadata gagal.
      await apiClient
        .delete(`/storage/${MEDIA_BUCKET}`, { path: uploaded.path })
        .catch(() => undefined);
      throw uploadError;
    }
  },

  async removeBackgroundMusicFile(path: string): Promise<void> {
    if (!path.startsWith('music/')) return;
    await apiClient.delete(`/storage/${MEDIA_BUCKET}`, { path });
  },

  getGamification: () => apiClient.get<Json>('/admin/gamification'),
  getItems: () => apiClient.get<Json>('/admin/items'),
  saveItem: (payload: Json, reason: string) =>
    apiClient.put<Json>('/admin/items', { payload, reason }),
  setEventReward: (eventId: string, itemId: string | null, quantity: number, reason: string) =>
    apiClient.post<Json>(`/admin/events/${encodeURIComponent(eventId)}/reward`, {
      itemId,
      quantity,
      reason,
    }),
  distributeItem: (username: string, itemId: string, delta: number, reason: string) =>
    apiClient.post<Json>('/admin/items/distribute', { username, itemId, delta, reason }),
  getDiamondOverview: (limit: number) =>
    apiClient.get<Json>('/admin/diamonds', { limit }),
  saveQuestDiamonds: (questId: string, rewardDiamonds: number, reason: string) =>
    apiClient.patch<Json>(`/admin/quests/${encodeURIComponent(questId)}/diamonds`, {
      rewardDiamonds,
      reason,
    }),
  saveDiamondExchangeRate: (
    diamonds: number,
    coins: number,
    isActive: boolean,
    sortOrder: number,
    reason: string,
  ) =>
    apiClient.put<Json>('/admin/diamond-rates', {
      diamonds,
      coins,
      isActive,
      sortOrder,
      reason,
    }),
  saveGameCatalog: (kind: string, payload: Json, reason: string) =>
    apiClient.put<Json>('/admin/game-catalog', { kind, payload, reason }),
  saveHeartSettings: (regenMinutes: number) =>
    apiClient.post<Json>('/admin/hearts/settings', { regenMinutes }),
  saveShopItem: (payload: Json, reason: string) =>
    apiClient.put<Json>('/admin/shop-items', { payload, reason }),

  async uploadProductImage(file: File): Promise<{ url: string; path: string }> {
    const mime = file.type.toLowerCase();
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) {
      throw new Error('Format foto produk harus JPG, JPEG, PNG, atau WebP.');
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('Ukuran foto produk maksimal 5 MB.');
    }

    const safeName = file.name.toLowerCase().replace(/[^a-z0-9._-]/g, '-');
    const path = `shop/${crypto.randomUUID()}-${safeName}`;
    return uploadToContentMedia(path, file);
  },

  async removeProductImage(path: string): Promise<void> {
    if (!path.startsWith('shop/')) return;
    await apiClient.delete(`/storage/${MEDIA_BUCKET}`, { path });
  },

  /**
   * Background peta belajar memakai bucket content-media pada folder background/
   * agar dapat dimuat publik tanpa jalur tambahan.
   */
  async uploadBackgroundImage(
    file: File,
    slot: 'desktop' | 'mobile',
  ): Promise<{ url: string; path: string }> {
    const mime = file.type.toLowerCase();
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) {
      throw new Error('Format background harus JPG, PNG, atau WebP.');
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new Error('Ukuran gambar background maksimal 10 MB.');
    }

    const safeName = file.name.toLowerCase().replace(/[^a-z0-9._-]/g, '-');
    const path = `background/${slot}/${crypto.randomUUID()}-${safeName}`;
    return uploadToContentMedia(path, file);
  },

  listSocial: (search: string, status: string, page: number, pageSize: number) =>
    apiClient.get<Json>('/admin/social', { search, status, page, pageSize }),
  listFriendQuests: (search: string) =>
    apiClient.get<Json>('/admin/friend-quests', { search }),
  removeFriendship: (friendshipId: string, reason: string) =>
    apiClient.delete<Json>(`/admin/friendships/${encodeURIComponent(friendshipId)}`, { reason }),
  updateFriendQuest: (
    questId: string,
    targetXp: number,
    rewardXp: number,
    rewardCoins: number,
    reason: string,
  ) =>
    apiClient.patch<Json>(`/admin/friend-quests/${encodeURIComponent(questId)}`, {
      targetXp,
      rewardXp,
      rewardCoins,
      reason,
    }),

  getAuditLogs: (limit: number) => apiClient.get<Json>('/admin/audit-logs', { limit }),
  getRolePermissions: () =>
    apiClient.get<Array<{ role: string; permission: string }>>('/admin/role-permissions'),
  setRolePermission: (role: AppRole, permission: string, allowed: boolean, reason: string) =>
    apiClient.patch<Json>('/admin/role-permissions', { role, permission, allowed, reason }),
  getContentHealth: () => apiClient.get<Json>('/admin/content-health'),

  async uploadMedia(file: File, altText: string, width: number | null, height: number | null) {
    const mime = file.type.toLowerCase();
    const kind = mime.startsWith('image/')
      ? 'image'
      : mime.startsWith('audio/')
        ? 'audio'
        : mime.startsWith('video/')
          ? 'video'
          : '';
    if (!kind) throw new Error('Format file tidak didukung. Gunakan gambar, audio, atau video.');

    const safeName = file.name.toLowerCase().replace(/[^a-z0-9._-]/g, '-');
    const path = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}-${safeName}`;
    const uploaded = await uploadToContentMedia(path, file);

    return apiClient.post<Json>('/admin/media/register', {
      storagePath: uploaded.path,
      url: uploaded.url,
      kind,
      mimeType: mime,
      sizeBytes: file.size,
      altText,
      width,
      height,
    });
  },
};
