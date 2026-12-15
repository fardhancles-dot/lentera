import { apiClient } from '../services/api/client';
import type { Json } from '../types/database';

/**
 * Konten publik dibaca dari endpoint tanpa autentikasi; backend hanya
 * mengembalikan halaman terbit, pengumuman aktif, dan satu baris pengaturan.
 */
export const contentRepository = {
  getSiteContent(): Promise<Json> {
    return apiClient.get<Json>('/content/site');
  },

  getPage(slug: string): Promise<Json> {
    return apiClient.get<Json>(`/content/pages/${encodeURIComponent(slug)}`);
  },

  getAnnouncements(): Promise<Json> {
    return apiClient.get<Json>('/content/announcements');
  },
};
