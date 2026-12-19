import { adminRoutes } from './modules/admin.routes.js';
import { authRoutes } from './modules/auth.routes.js';
import { curriculumRoutes } from './modules/curriculum.routes.js';
import { developerRoutes } from './modules/developer.routes.js';
import { gameplayRoutes } from './modules/gameplay.routes.js';
import { multiplayerRoutes } from './modules/multiplayer.routes.js';
import { profileRoutes } from './modules/profile.routes.js';
import { socialRoutes } from './modules/social.routes.js';
import { storageRoutes } from './modules/storage.routes.js';
import { healthRoutes } from './modules/health.routes.js';
import type { RouteSpec } from './http/types.js';

/** Daftar seluruh endpoint API. Sumber tunggal untuk router dan OpenAPI. */
export const apiRoutes: RouteSpec[] = [
  ...healthRoutes,
  ...authRoutes,
  ...profileRoutes,
  ...curriculumRoutes,
  ...gameplayRoutes,
  ...multiplayerRoutes,
  ...socialRoutes,
  ...developerRoutes,
  ...adminRoutes,
  ...storageRoutes,
];
