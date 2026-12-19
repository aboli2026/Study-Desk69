import React from 'react';
import {
  CheckCircle2,
  Clock,
  Coffee,
  Flame,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PomodoroMode, PomodoroSettings } from '../types';
import { PomodoroMusicCard } from './PomodoroMusicCard';

interface PomodoroViewProps {
  mode: PomodoroMode;
  timeLeft: number;
  isRunning: boolean;
  completedCount: number;
  sessionElapsedSeconds: number;
  settings: PomodoroSettings;
  onSwitchMode: (mode: PomodoroMode) => void;
  onTogglePlay: () => void;
  onReset: () => void;
  onFinalizeEarly: () => void;
  onAddTime: (mins: number) => void;
  onUpdateSettings: (settings: PomodoroSettings) => void;
}

const DIAL_SIZE = 320;
const DIAL_CENTER = DIAL_SIZE / 2;
const DIAL_RADIUS = 126;
const DIAL_CIRCUMFERENCE = 2 * Math.PI * DIAL_RADIUS;

// Precompute 60 calibrated precision ticks once at module scope (zero per-second allocation)
const DIAL_TICKS = Array.from({ length: 60 }, (_, idx) => {
  const angleRad = ((idx * 6 - 90) * Math.PI) / 180;
  const isCardinal = idx % 15 === 0;
  const isMajor = idx % 5 === 0;
  const outerR = DIAL_RADIUS - 15;
  const innerR = isCardinal ? outerR - 10 : isMajor ? outerR - 7 : outerR - 3.5;
  return {
    idx,
    isCardinal,
    isMajor,
    ratio: idx / 60,
    x1: DIAL_CENTER + innerR * Math.cos(angleRad),
    y1: DIAL_CENTER + innerR * Math.sin(angleRad),
    x2: DIAL_CENTER + outerR * Math.cos(angleRad),
    y2: DIAL_CENTER + outerR * Math.sin(angleRad),
  };
});

export const PomodoroView: React.FC<PomodoroViewProps> = React.memo(({
  mode,
  timeLeft,
  isRunning,
  completedCount,
  sessionElapsedSeconds,
  settings,
  onSwitchMode,
  onTogglePlay,
  onReset,
  onFinalizeEarly,
  onAddTime,
  onUpdateSettings,
}) => {
  const activeDurationMinutes =
    mode === 'focus'
      ? settings.focusDuration
      : mode === 'short-break'
      ? settings.shortBreakDuration
      : settings.longBreakDuration;

  const safeTotal = Math.max(1, activeDurationMinutes * 60);
  const clampedTimeLeft = Math.max(0, timeLeft);
  const progress = Math.max(0, Math.min(1, 1 - clampedTimeLeft / safeTotal));
  const progressPercent = Math.round(progress * 100);

  const mins = Math.floor(clampedTimeLeft / 60);
  const secs = clampedTimeLeft % 60;
  const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const strokeDashoffset = DIAL_CIRCUMFERENCE * (1 - progress);
  const headAngleRad = ((progress * 360 - 90) * Math.PI) / 180;
  const headX = DIAL_CENTER + DIAL_RADIUS * Math.cos(headAngleRad);
  const headY = DIAL_CENTER + DIAL_RADIUS * Math.sin(headAngleRad);

  const modeMeta: Record<
    PomodoroMode,
    {
      label: string;
      subtitle: string;
      ctaClass: string;
      ringStrokeClass: string;
      tickActiveClass: string;
      dotStrokeClass: string;
      accentTextClass: string;
      badgeBgClass: string;
      ambientGlowClass: string;
      switcherActiveClass: string;
    }
  > = {
    focus: {
      label: 'تمرکز عمیق',
      subtitle: 'زمان مطالعه متمرکز بدون حواس‌پرتی',
      ctaClass:
        'bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-950 shadow-[0_10px_24px_-6px_rgba(23,23,23,0.35)] dark:shadow-[0_10px_24px_-6px_rgba(255,255,255,0.2)]',
      ringStrokeClass: 'stroke-neutral-900 dark:stroke-white',
      tickActiveClass: 'stroke-neutral-700 dark:stroke-neutral-200',
      dotStrokeClass: 'stroke-neutral-900 dark:stroke-white',
      accentTextClass: 'text-neutral-700 dark:text-neutral-200',
      badgeBgClass: 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950',
      ambientGlowClass: 'from-neutral-900/[0.035] dark:from-white/[0.045]',
      switcherActiveClass: 'bg-white dark:bg-neutral-900 text-neutral-950 dark:text-white shadow-xs',
    },
    'short-break': {
      label: 'استراحت کوتاه',
      subtitle: 'تنفس عمیق و استراحت کوتاه چشم‌ها',
      ctaClass:
        'bg-emerald-600 hover:bg-emerald-500 text-white shadow-[0_10px_24px_-6px_rgba(5,150,105,0.4)]',
      ringStrokeClass: 'stroke-emerald-600 dark:stroke-emerald-400',
      tickActiveClass: 'stroke-emerald-600/80 dark:stroke-emerald-400/80',
      dotStrokeClass: 'stroke-emerald-600 dark:stroke-emerald-400',
      accentTextClass: 'text-emerald-700 dark:text-emerald-400',
      badgeBgClass: 'bg-emerald-600 text-white',
      ambientGlowClass: 'from-emerald-500/[0.06] dark:from-emerald-400/[0.06]',
      switcherActiveClass:
        'bg-white dark:bg-neutral-900 text-emerald-700 dark:text-emerald-400 shadow-xs',
    },
    'long-break': {
      label: 'استراحت بلند',
      subtitle: 'بازیابی انرژی پس از یک چرخه کامل',
      ctaClass:
        'bg-sky-600 hover:bg-sky-500 text-white shadow-[0_10px_24px_-6px_rgba(2,132,199,0.4)]',
      ringStrokeClass: 'stroke-sky-600 dark:stroke-sky-400',
      tickActiveClass: 'stroke-sky-600/80 dark:stroke-sky-400/80',
      dotStrokeClass: 'stroke-sky-600 dark:stroke-sky-400',
      accentTextClass: 'text-sky-700 dark:text-sky-400',
      badgeBgClass: 'bg-sky-600 text-white',
      ambientGlowClass: 'from-sky-500/[0.06] dark:from-sky-400/[0.06]',
      switcherActiveClass:
        'bg-white dark:bg-neutral-900 text-sky-700 dark:text-sky-400 shadow-xs',
    },
  };

  const currentMeta = modeMeta[mode];
  const totalRounds = Math.max(1, settings.roundsBeforeLongBreak);
  const completedInCycle = completedCount % totalRounds;
  const isCycleJustFinished = completedCount > 0 && completedInCycle === 0;
  const activeCycleStep = isCycleJustFinished ? totalRounds : completedInCycle;
  const remainingUntilLongBreak = isCycleJustFinished
    ? totalRounds
    : totalRounds - completedInCycle;

  const isSoundEnabled = settings.soundVolume > 0;
  const recordableMinutes = Math.floor(sessionElapsedSeconds / 60);
  const hasStartedMidSession = clampedTimeLeft < safeTotal && clampedTimeLeft > 0;

  const adjustDuration = (
    field: 'focusDuration' | 'shortBreakDuration' | 'longBreakDuration',
    delta: number,
    min: number,
    max: number
  ) => {
    const next = Math.max(min, Math.min(max, settings[field] + delta));
    if (next === settings[field]) return;
    onUpdateSettings({
      ...settings,
      [field]: next,
    });
  };

  return (
    <div
      className="flex-1 flex flex-col h-full bg-neutral-100/80 dark:bg-neutral-950 overflow-hidden select-none font-sans"
      dir="rtl"
    >
      {/* Top Bar */}
      <header className="bg-white/95 dark:bg-neutral-900/95 backdrop-blur-md border-b border-neutral-200/70 dark:border-neutral-800/80 shadow-[0_6px_20px_-6px_rgba(0,0,0,0.06)] dark:shadow-[0_6px_20px_-6px_rgba(0,0,0,0.45)] relative z-10 px-4 sm:px-8 py-3.5 shrink-0">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shadow-sm shrink-0 transition-colors ${currentMeta.badgeBgClass}`}
            >
              {mode === 'focus' ? (
                <Timer className="w-5 h-5" />
              ) : (
                <Coffee className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-neutral-950 dark:text-neutral-50 tracking-tight whitespace-nowrap">
                تایمر پومودورو
              </h1>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 whitespace-nowrap truncate">
                {currentMeta.subtitle}
              </p>
            </div>
          </div>

          {/* Mode Segmented Switcher */}
          <nav
            aria-label="حالت تایمر پومودورو"
            className="flex items-center gap-1 p-1 bg-neutral-100/90 dark:bg-neutral-800/90 border border-neutral-200/70 dark:border-neutral-700/70 rounded-2xl w-full sm:w-auto"
          >
            {(
              [
                { id: 'focus', label: 'مطالعه' },
                { id: 'short-break', label: 'استراحت کوتاه' },
                { id: 'long-break', label: 'استراحت بلند' },
              ] as { id: PomodoroMode; label: string }[]
            ).map((item) => {
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSwitchMode(item.id)}
                  className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/25 dark:focus-visible:ring-white/25 ${
                    active
                      ? currentMeta.switcherActiveClass
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 custom-column-scroll">
        <div className="max-w-5xl mx-auto space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Primary Focal Anchor: Precision Chronometer */}
            <section
              aria-label="صفحه تایمر"
              style={{ animationDelay: '35ms' }}
              className="tab-section-rise relative overflow-hidden lg:col-span-7 bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-3xl p-6 sm:p-8 shadow-[0_12px_32px_-6px_rgba(0,0,0,0.07),0_2px_8px_-2px_rgba(0,0,0,0.04)] dark:shadow-[0_12px_32px_-6px_rgba(0,0,0,0.5)] flex flex-col items-center justify-between gap-7"
            >
              {/* Soft Atmospheric Radial Backdrop */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 top-0 h-72 bg-radial ${currentMeta.ambientGlowClass} to-transparent transition-opacity duration-500 ${
                  isRunning ? 'opacity-100' : 'opacity-65'
                }`}
              />

              {/* Precision Vector Chronometer Dial */}
              <div className="relative w-68 h-68 sm:w-[304px] sm:h-[304px] flex items-center justify-center shrink-0 mt-1">
                <svg
                  className="w-full h-full"
                  viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
                  aria-hidden="true"
                >
                  {/* Outer Instrument Bezel Hairline */}
                  <circle
                    cx={DIAL_CENTER}
                    cy={DIAL_CENTER}
                    r={DIAL_RADIUS + 18}
                    fill="none"
                    strokeWidth="1"
                    className="stroke-neutral-200/75 dark:stroke-neutral-800/80"
                  />

                  {/* Inner Typography Frame Hairline */}
                  <circle
                    cx={DIAL_CENTER}
                    cy={DIAL_CENTER}
                    r={DIAL_RADIUS - 32}
                    fill="none"
                    strokeWidth="1"
                    className="stroke-neutral-100 dark:stroke-neutral-800/70"
                  />

                  {/* 60 Calibrated Precision Ticks */}
                  <g>
                    {DIAL_TICKS.map((t) => {
                      const isPassed = progress > 0.005 && t.ratio <= progress;
                      return (
                        <line
                          key={t.idx}
                          x1={t.x1}
                          y1={t.y1}
                          x2={t.x2}
                          y2={t.y2}
                          strokeWidth={t.isCardinal ? 2 : t.isMajor ? 1.5 : 1}
                          strokeLinecap="round"
                          className={`transition-colors duration-300 ${
                            isPassed
                              ? currentMeta.tickActiveClass
                              : t.isCardinal
                              ? 'stroke-neutral-300 dark:stroke-neutral-600'
                              : t.isMajor
                              ? 'stroke-neutral-300/80 dark:stroke-neutral-700'
                              : 'stroke-neutral-200/80 dark:stroke-neutral-800'
                          }`}
                        />
                      );
                    })}
                  </g>

                  {/* Track Ring */}
                  <circle
                    cx={DIAL_CENTER}
                    cy={DIAL_CENTER}
                    r={DIAL_RADIUS}
                    fill="none"
                    strokeWidth="8"
                    className="stroke-neutral-100 dark:stroke-neutral-800"
                  />

                  {/* Active Progress Arc */}
                  <circle
                    cx={DIAL_CENTER}
                    cy={DIAL_CENTER}
                    r={DIAL_RADIUS}
                    fill="none"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={DIAL_CIRCUMFERENCE}
                    strokeDashoffset={strokeDashoffset}
                    transform={`rotate(-90 ${DIAL_CENTER} ${DIAL_CENTER})`}
                    className={`${currentMeta.ringStrokeClass} transition-[stroke-dashoffset] duration-300 ease-out`}
                  />

                  {/* Leading Frontier Jewel */}
                  {progress > 0.005 && (
                    <g>
                      <circle
                        cx={headX}
                        cy={headY}
                        r="8"
                        className="fill-white/75 dark:fill-neutral-900/75"
                      />
                      <circle
                        cx={headX}
                        cy={headY}
                        r="5.25"
                        strokeWidth="3"
                        className={`fill-white dark:fill-neutral-900 ${currentMeta.dotStrokeClass}`}
                      />
                    </g>
                  )}
                </svg>

                {/* Center Clock & Unboxed Metadata */}
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-8">
                  <span
                    className={`text-xs font-extrabold tracking-tight mb-2 ${currentMeta.accentTextClass}`}
                  >
                    {currentMeta.label}
                  </span>

                  <div
                    dir="ltr"
                    className="text-[52px] sm:text-[62px] leading-none font-black tracking-tight text-neutral-950 dark:text-white font-mono tabular-nums"
                  >
                    {formattedTime}
                  </div>

                  <div className="mt-3.5 flex items-center justify-center gap-2 text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 tabular-nums">
                    <span>{progressPercent}٪</span>
                    <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">
                      •
                    </span>
                    <span>
                      {recordableMinutes >= 1 ? (
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {recordableMinutes} دقیقه قابل ثبت
                        </span>
                      ) : (
                        <span>هدف {activeDurationMinutes} دقیقه</span>
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Primary Transport Dock */}
              <div className="relative w-full flex flex-col items-center gap-3">
                <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    onClick={onReset}
                    aria-label="بازنشانی زمان"
                    title="بازنشانی زمان"
                    className="w-12 h-12 rounded-2xl bg-neutral-100/90 dark:bg-neutral-800/90 hover:bg-neutral-200/90 dark:hover:bg-neutral-700 border border-neutral-200/70 dark:border-neutral-700/80 text-neutral-700 dark:text-neutral-200 flex items-center justify-center cursor-pointer ios-spring-btn shrink-0 transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={onTogglePlay}
                    className={`px-9 sm:px-10 h-12 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer ios-spring-btn whitespace-nowrap shrink-0 transition-all ${currentMeta.ctaClass}`}
                  >
                    {isRunning ? (
                      <>
                        <Pause className="w-4 h-4 fill-current" />
                        <span>توقف موقت</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-current" />
                        <span>{hasStartedMidSession ? 'ادامه' : 'شروع'}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onAddTime(5)}
                    title="افزودن ۵ دقیقه به تایمر فعلی"
                    className="h-12 px-4 rounded-2xl bg-neutral-100/90 dark:bg-neutral-800/90 hover:bg-neutral-200/90 dark:hover:bg-neutral-700 border border-neutral-200/70 dark:border-neutral-700/80 text-neutral-800 dark:text-neutral-200 text-xs font-bold flex items-center gap-1 cursor-pointer ios-spring-btn tabular-nums whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>۵ دقیقه</span>
                  </button>
                </div>

                {sessionElapsedSeconds >= 60 && (
                  <button
                    type="button"
                    onClick={onFinalizeEarly}
                    className="px-4 py-2 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 border border-emerald-200/80 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>پایان و ثبت نشست تا الان در آمار</span>
                  </button>
                )}
              </div>
            </section>

            {/* Companion Panel: Cycle Progress, Quick Durations & Session Preferences */}
            <aside
              aria-label="تنظیمات و وضعیت دوره"
              style={{ animationDelay: '70ms' }}
              className="tab-section-rise lg:col-span-5 bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-3xl p-5 sm:p-6 shadow-[0_12px_32px_-6px_rgba(0,0,0,0.07),0_2px_8px_-2px_rgba(0,0,0,0.04)] dark:shadow-[0_12px_32px_-6px_rgba(0,0,0,0.5)] flex flex-col justify-between divide-y divide-neutral-100 dark:divide-neutral-800"
            >
              {/* 1. Cycle Progress */}
              <div className="pb-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200/60 dark:border-amber-800/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <Flame className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-xs font-extrabold text-neutral-900 dark:text-neutral-100">
                        دورهای تکمیل‌شده
                      </h2>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">
                        {remainingUntilLongBreak} دور تا استراحت بلند
                      </p>
                    </div>
                  </div>
                  <span className="text-2xl font-black text-neutral-950 dark:text-white tabular-nums shrink-0 leading-none">
                    {completedCount}
                  </span>
                </div>

                {/* Stepped Cycle Track */}
                <div className="flex items-center gap-1.5 pt-0.5" aria-hidden="true">
                  {Array.from({ length: totalRounds }).map((_, idx) => {
                    const filled = idx < activeCycleStep;
                    const isCurrentFocus =
                      mode === 'focus' && !filled && idx === activeCycleStep;
                    return (
                      <div
                        key={idx}
                        className={`h-2 flex-1 rounded-full transition-colors ${
                          filled
                            ? 'bg-neutral-900 dark:bg-white'
                            : isCurrentFocus
                            ? 'bg-neutral-400/90 dark:bg-neutral-500'
                            : 'bg-neutral-100 dark:bg-neutral-800'
                        }`}
                      />
                    );
                  })}
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      mode === 'long-break' || isCycleJustFinished
                        ? 'bg-sky-50 dark:bg-sky-950/70 text-sky-600 dark:text-sky-400'
                        : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-400 dark:text-neutral-500'
                    }`}
                  >
                    <Coffee className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>

              {/* 2. Quick Duration Controls */}
              <div className="py-5 space-y-4">
                {/* Focus Presets + Fine Stepper */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-neutral-400 dark:text-neutral-500" />
                      <span>مدت مطالعه</span>
                    </span>
                    <div className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-neutral-100/90 dark:bg-neutral-800/90 border border-neutral-200/60 dark:border-neutral-700/60">
                      <button
                        type="button"
                        onClick={() => adjustDuration('focusDuration', -5, 5, 120)}
                        aria-label="کاهش ۵ دقیقه مطالعه"
                        className="w-6.5 h-6.5 rounded-lg hover:bg-white dark:hover:bg-neutral-700 text-neutral-600 dark:text-neutral-300 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="text-xs font-extrabold text-neutral-900 dark:text-neutral-100 tabular-nums min-w-[54px] text-center">
                        {settings.focusDuration} دقیقه
                      </span>
                      <button
                        type="button"
                        onClick={() => adjustDuration('focusDuration', 5, 5, 120)}
                        aria-label="افزایش ۵ دقیقه مطالعه"
                        className="w-6.5 h-6.5 rounded-lg hover:bg-white dark:hover:bg-neutral-700 text-neutral-600 dark:text-neutral-300 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-neutral-100/90 dark:bg-neutral-800/80 border border-neutral-200/60 dark:border-neutral-700/60">
                    {[25, 45, 50, 60].map((d) => {
                      const active = settings.focusDuration === d;
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              ...settings,
                              focusDuration: d,
                            })
                          }
                          className={`py-2 rounded-xl text-xs font-bold tabular-nums whitespace-nowrap cursor-pointer transition-all ${
                            active
                              ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 shadow-xs'
                              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                          }`}
                        >
                          {d} د
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Short & Long Break Quick Selectors */}
                <div className="grid grid-cols-2 gap-3 pt-0.5">
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 block">
                      استراحت کوتاه
                    </span>
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-neutral-100/90 dark:bg-neutral-800/80 border border-neutral-200/60 dark:border-neutral-700/60">
                      {[5, 10, 15].map((d) => {
                        const active = settings.shortBreakDuration === d;
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() =>
                              onUpdateSettings({
                                ...settings,
                                shortBreakDuration: d,
                              })
                            }
                            className={`py-1.5 rounded-lg text-[11px] font-bold tabular-nums cursor-pointer transition-all ${
                              active
                                ? 'bg-emerald-600 text-white shadow-2xs'
                                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                            }`}
                          >
                            {d} د
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 block">
                      استراحت بلند
                    </span>
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-neutral-100/90 dark:bg-neutral-800/80 border border-neutral-200/60 dark:border-neutral-700/60">
                      {[15, 20, 30].map((d) => {
                        const active = settings.longBreakDuration === d;
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() =>
                              onUpdateSettings({
                                ...settings,
                                longBreakDuration: d,
                              })
                            }
                            className={`py-1.5 rounded-lg text-[11px] font-bold tabular-nums cursor-pointer transition-all ${
                              active
                                ? 'bg-sky-600 text-white shadow-2xs'
                                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                            }`}
                          >
                            {d} د
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Quick Session Preferences */}
              <div className="pt-5 space-y-3">
                <div className="flex items-center justify-between gap-3 py-0.5">
                  <div className="min-w-0">
                    <span className="text-xs font-extrabold text-neutral-800 dark:text-neutral-200 block">
                      شروع خودکار استراحت
                    </span>
                    <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mt-0.5">
                      بلافاصله پس از پایان مطالعه
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.autoStartBreaks}
                    onClick={() =>
                      onUpdateSettings({
                        ...settings,
                        autoStartBreaks: !settings.autoStartBreaks,
                      })
                    }
                    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full p-0.5 transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 dark:focus-visible:ring-neutral-200 ${
                      settings.autoStartBreaks ? 'bg-[#34C759]' : 'bg-neutral-200 dark:bg-neutral-700'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-6 w-6 rounded-full bg-white shadow-md transform transition-transform duration-200 ease-in-out ${
                        settings.autoStartBreaks ? '-translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 py-0.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 flex items-center justify-center shrink-0">
                      {isSoundEnabled ? (
                        <Volume2 className="w-4 h-4" />
                      ) : (
                        <VolumeX className="w-4 h-4 text-neutral-400 dark:text-neutral-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-extrabold text-neutral-800 dark:text-neutral-200 block">
                        صدای پایان دوره
                      </span>
                      <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mt-0.5">
                        هشدار ملایم هنگام اتمام تایمر
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isSoundEnabled}
                    onClick={() =>
                      onUpdateSettings({
                        ...settings,
                        soundVolume: isSoundEnabled ? 0 : 0.7,
                      })
                    }
                    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full p-0.5 transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 dark:focus-visible:ring-neutral-200 ${
                      isSoundEnabled ? 'bg-[#34C759]' : 'bg-neutral-200 dark:bg-neutral-700'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-6 w-6 rounded-full bg-white shadow-md transform transition-transform duration-200 ease-in-out ${
                        isSoundEnabled ? '-translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </aside>
          </div>

          {/* Dedicated Local Music Player Card (independent from PDF library & persistent across tabs) */}
          <div style={{ animationDelay: '105ms' }} className="tab-section-rise">
            <PomodoroMusicCard />
          </div>
        </div>
      </main>
    </div>
  );
});
