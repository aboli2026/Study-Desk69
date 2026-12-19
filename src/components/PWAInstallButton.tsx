import React, { useEffect, useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="px-3.5 py-2 rounded-xl bg-neutral-900 dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-neutral-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shadow-xs ios-spring-btn"
      >
        <Download className="w-3.5 h-3.5" />
        <span>نصب آفلاین برنامه</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="px-3 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200/80 dark:hover:bg-neutral-700 border border-neutral-200/70 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>نصب در آیفون</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-black/55 backdrop-blur-2xs p-4"
            dir="rtl"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-6 shadow-2xl space-y-3 animate-ios-modal"
            >
              <h3 className="text-base font-extrabold text-neutral-950 dark:text-white">
                نصب آفلاین در آیفون و آیپد
              </h3>
              <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                ۱. دکمه <strong>اشتراک‌گذاری (Share)</strong> در نوار پایین سافاری را بزنید.
                <br />
                ۲. گزینه <strong>Add to Home Screen</strong> را انتخاب کنید تا برنامه همیشه به صورت آفلاین در دسترس باشد.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-bold cursor-pointer ios-spring-btn"
              >
                متوجه شدم
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (isOnline) {
      setDismissed(false);
    }
  }, [isOnline]);

  if (isOnline || dismissed) {
    return null;
  }

  return (
    <div
      dir="rtl"
      className="fixed bottom-4 left-4 z-[90] flex items-center gap-2 rounded-2xl bg-neutral-900/95 dark:bg-neutral-800/95 text-white border border-neutral-700/80 px-3.5 py-2 text-xs font-semibold shadow-xl backdrop-blur-sm animate-ios-jelly"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>حالت آفلاین — تمام فایل‌ها و یادداشت‌ها محلی در دسترس است</span>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="p-0.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
        aria-label="بستن"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
