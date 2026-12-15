import { contentService } from '../services/content.service';

/**
 * Applies the one global background configured in Admin CMS. The same two URLs
 * (desktop and mobile) are exposed as CSS variables, so the subject map and the
 * gameplay pages always render the same image without a second setting.
 */
export function applyGlobalBackground(root: HTMLElement): void {
  const { backgroundDesktopUrl, backgroundMobileUrl } = contentService.settings;
  const desktop = backgroundDesktopUrl.trim();
  const mobile = backgroundMobileUrl.trim();
  if (!desktop && !mobile) return;

  const cssUrl = (value: string): string => `url("${value.replace(/"/g, '\\"')}")`;
  root.dataset.globalBackground = 'true';
  if (desktop) root.style.setProperty('--global-bg-desktop', cssUrl(desktop));
  if (mobile) root.style.setProperty('--global-bg-mobile', cssUrl(mobile));
}
