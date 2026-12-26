import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { getPlatformControls } from '@/lib/platform-settings';

export default async function TestMvpLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const controls = await getPlatformControls();
  const showBanner =
    (controls.announcement_enabled && controls.announcement_text.trim().length > 0) ||
    controls.maintenance_mode ||
    controls.uploads_paused;

  const bannerText =
    controls.announcement_enabled && controls.announcement_text.trim().length > 0
      ? controls.announcement_text.trim()
      : controls.maintenance_mode
        ? 'Platform maintenance is active. Some write actions are temporarily paused.'
        : 'New material uploads are temporarily paused by administrators.';

  const bannerToneClass =
    controls.announcement_tone === 'danger' || controls.maintenance_mode
      ? 'border-red-200 bg-red-50 text-red-900 dark:border-red-900/50 dark:bg-red-950/60 dark:text-red-200'
      : controls.announcement_tone === 'warning' || controls.uploads_paused
        ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/60 dark:text-amber-200'
        : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/60 dark:text-emerald-200';

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAF8] text-neutral-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-emerald-600 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>
      <SiteHeader />
      {showBanner && (
        <div
          role="status"
          className={`border-b px-4 py-2 text-center text-xs font-medium ${bannerToneClass}`}
        >
          {bannerText}
        </div>
      )}
      <div id="main-content" className="flex-1">
        {children}
      </div>
      <SiteFooter />
    </div>
  );
}
