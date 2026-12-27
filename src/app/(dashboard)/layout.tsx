import { TopBar } from '@/components/nav/TopBar';
import { PlayerBar } from '@/components/player/PlayerBar';
import { MediaSessionBridge } from '@/components/player/MediaSessionBridge';
import { UploadsTray } from '@/components/upload/UploadsTray';
import { StemWarmup } from '@/components/system/StemWarmup';
import { WidgetErrorBoundary } from '@/components/system/WidgetErrorBoundary';
import { LabelOsFlagProvider } from '@/components/labelos/LabelOsFlag';
import { isLabelOsEnabled } from '@/lib/labelos/flag';

/**
 * Each always-on widget is isolated. React tears down the whole tree when a
 * component throws, so without these boundaries a crash in any accessory widget
 * blanks every dashboard route — which is exactly what a malformed persisted
 * upload used to do. `children` is deliberately NOT wrapped: if the page itself
 * fails, the user should see Next's error UI rather than an empty shell.
 */
export default function DashboardGroupLayout({ children }: { children: React.ReactNode }) {
  // Label OS (LABEL-09): off, the provider only says so, and nothing below
  // renders or requests anything it did not before.
  return (
    <LabelOsFlagProvider enabled={isLabelOsEnabled()}>
    <div className="beat-workspace min-h-screen bg-[var(--bg-page)]">
      <WidgetErrorBoundary name="TopBar"><TopBar /></WidgetErrorBoundary>
      {/* Single-row nav: the hub surfaces live in dropdowns, not a second row. */}
      <main className="pt-14 pb-28 min-h-screen">
        {children}
      </main>
      <WidgetErrorBoundary name="PlayerBar"><PlayerBar enableTrackActions /></WidgetErrorBoundary>
      <WidgetErrorBoundary name="MediaSessionBridge"><MediaSessionBridge /></WidgetErrorBoundary>
      <WidgetErrorBoundary name="UploadsTray"><UploadsTray /></WidgetErrorBoundary>
      <WidgetErrorBoundary name="StemWarmup"><StemWarmup /></WidgetErrorBoundary>
    </div>
    </LabelOsFlagProvider>
  );
}
