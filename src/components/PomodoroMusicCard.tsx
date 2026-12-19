import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import {
  Link2,
  ListMusic,
  Music,
  Pause,
  Pencil,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AUDIO_INPUT_ACCEPT, LocalMusicTrackMeta } from '../utils/musicStorage';
import { pomodoroMusicPlayer } from '../utils/pomodoroMusicPlayer';

function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '00:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const PomodoroMusicCard: React.FC = React.memo(() => {
  const player = useSyncExternalStore(
    pomodoroMusicPlayer.subscribe,
    pomodoroMusicPlayer.getSnapshot
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isPlaylistOpen, setIsPlaylistOpen] = useState(false);
  const [trackPendingDelete, setTrackPendingDelete] = useState<LocalMusicTrackMeta | null>(null);
  const [trackPendingRename, setTrackPendingRename] = useState<LocalMusicTrackMeta | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  useEffect(() => {
    if (!trackPendingDelete && !trackPendingRename) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTrackPendingDelete(null);
        setTrackPendingRename(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [trackPendingDelete, trackPendingRename]);

  const activeTrack =
    player.tracks.find((t) => t.id === player.currentTrackId) ||
    player.tracks[0] ||
    null;

  const effectiveDuration = Math.max(0, player.duration || activeTrack?.duration || 0);
  const clampedCurrent = Math.min(player.currentTime, effectiveDuration || player.currentTime);
  const progressRatio =
    effectiveDuration > 0 ? Math.max(0, Math.min(1, clampedCurrent / effectiveDuration)) : 0;

  const autoPlayAfterPickRef = useRef(false);

  const handleOpenPicker = async (autoPlay = false) => {
    autoPlayAfterPickRef.current = autoPlay;
    const hasNativePicker =
      typeof (window as unknown as { showOpenFilePicker?: unknown }).showOpenFilePicker ===
      'function';
    const isTopLevel = (() => {
      try {
        return window.self === window.top;
      } catch {
        return false;
      }
    })();

    if (!hasNativePicker || !isTopLevel) {
      fileInputRef.current?.click();
      return;
    }

    const res = await pomodoroMusicPlayer.pickShortcutsViaNativePicker({ autoPlay });
    if (res === 'unsupported') {
      fileInputRef.current?.click();
    } else {
      autoPlayAfterPickRef.current = false;
    }
  };

  const handleFallbackFilePick = async (files: FileList | null) => {
    const shouldAutoPlay = autoPlayAfterPickRef.current;
    autoPlayAfterPickRef.current = false;
    if (!files || files.length === 0) return;
    await pomodoroMusicPlayer.addFilesFallback(files, { autoPlay: shouldAutoPlay });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <section
      aria-label="پخش‌کننده موزیک مطالعه"
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
          if (!isDraggingOver) setIsDraggingOver(true);
        }
      }}
      onDragLeave={() => {
        if (isDraggingOver) setIsDraggingOver(false);
      }}
      onDrop={(e) => {
        if (e.dataTransfer?.files?.length || e.dataTransfer?.items?.length) {
          e.preventDefault();
          setIsDraggingOver(false);
          void pomodoroMusicPlayer.addFromDataTransfer(e.dataTransfer);
        }
      }}
      className={`bg-white dark:bg-neutral-900 border rounded-2xl overflow-hidden shadow-[0_12px_30px_-4px_rgba(0,0,0,0.08),0_4px_10px_-2px_rgba(0,0,0,0.04)] dark:shadow-[0_12px_30px_-4px_rgba(0,0,0,0.45)] transition-colors ${
        isDraggingOver
          ? 'border-neutral-900 dark:border-white bg-neutral-50/70 dark:bg-neutral-800/40'
          : 'border-neutral-200/80 dark:border-neutral-800'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept={AUDIO_INPUT_ACCEPT}
        multiple
        className="hidden"
        onChange={(e) => void handleFallbackFilePick(e.target.files)}
      />

      {player.isLoadingLibrary ? (
        <div className="px-6 py-5 flex items-center gap-3 text-xs text-neutral-400 dark:text-neutral-500">
          <Music className="w-4 h-4 shrink-0" />
          <span>در حال بارگذاری موزیک...</span>
        </div>
      ) : player.tracks.length === 0 ? (
        <div className="px-5 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 flex items-center justify-center shrink-0">
              <Music className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-neutral-900 dark:text-neutral-100 truncate">
                موزیک مطالعه
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
                آهنگ‌های سیستم را انتخاب یا اینجا رها کنید
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={player.isAddingFiles}
            onClick={() => void handleOpenPicker()}
            className="px-4 py-2 rounded-xl bg-neutral-900 dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-neutral-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ios-spring-btn shrink-0 transition-colors disabled:opacity-60"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{player.isAddingFiles ? 'در حال افزودن...' : 'افزودن آهنگ'}</span>
          </button>
        </div>
      ) : (
        <>
          <div className="px-5 py-4 sm:px-6 sm:py-4.5 space-y-3.5">
            {/* Top Row: Track Identity + Transport & Utility Controls */}
            <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
              {/* Track Identity */}
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    player.isPlaying
                      ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  <Music className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-extrabold text-neutral-900 dark:text-neutral-100 truncate">
                    {activeTrack?.name || 'موزیک مطالعه'}
                  </h2>
                  <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">
                    <span>{player.isPlaying ? 'در حال پخش' : 'آماده پخش'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{player.tracks.length} آهنگ</span>
                  </div>
                </div>
              </div>

              {/* Minimal Controls */}
              <div dir="ltr" className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => pomodoroMusicPlayer.toggleShuffle()}
                  title="پخش تصادفی"
                  aria-label="پخش تصادفی"
                  aria-pressed={player.shuffle}
                  className={`hidden md:flex w-8 h-8 rounded-lg items-center justify-center cursor-pointer transition-colors ${
                    player.shuffle
                      ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-950 dark:text-white'
                      : 'text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                  }`}
                >
                  <Shuffle className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => void pomodoroMusicPlayer.playPrev()}
                  title="آهنگ قبلی"
                  aria-label="آهنگ قبلی"
                  className="w-8 h-8 rounded-lg text-neutral-600 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <SkipBack className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => void pomodoroMusicPlayer.togglePlay()}
                  title={player.isPlaying ? 'توقف' : 'پخش'}
                  aria-label={player.isPlaying ? 'توقف' : 'پخش'}
                  className="w-10 h-10 rounded-xl bg-neutral-900 dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-neutral-950 flex items-center justify-center shadow-xs cursor-pointer ios-spring-btn"
                >
                  {player.isPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void pomodoroMusicPlayer.playNext(false)}
                  title="آهنگ بعدی"
                  aria-label="آهنگ بعدی"
                  className="w-8 h-8 rounded-lg text-neutral-600 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <SkipForward className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => pomodoroMusicPlayer.toggleRepeatMode()}
                  title={player.repeatMode === 'one' ? 'تکرار همین آهنگ' : 'تکرار لیست'}
                  aria-label={player.repeatMode === 'one' ? 'تکرار همین آهنگ' : 'تکرار لیست'}
                  className={`hidden md:flex w-8 h-8 rounded-lg items-center justify-center cursor-pointer transition-colors ${
                    player.repeatMode === 'one'
                      ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-950 dark:text-white'
                      : 'text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                  }`}
                >
                  {player.repeatMode === 'one' ? (
                    <Repeat1 className="w-3.5 h-3.5" />
                  ) : (
                    <Repeat className="w-3.5 h-3.5" />
                  )}
                </button>

                <span
                  aria-hidden="true"
                  className="w-px h-5 bg-neutral-200 dark:bg-neutral-800 mx-1"
                />

                <button
                  type="button"
                  onClick={() => setIsPlaylistOpen((v) => !v)}
                  aria-expanded={isPlaylistOpen}
                  title="لیست آهنگ‌ها"
                  aria-label="لیست آهنگ‌ها"
                  className={`h-8 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer transition-colors ${
                    isPlaylistOpen
                      ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                      : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800'
                  }`}
                >
                  <ListMusic className="w-4 h-4" />
                  <span className="font-mono text-[11px] tabular-nums">{player.tracks.length}</span>
                </button>

                <button
                  type="button"
                  disabled={player.isAddingFiles}
                  onClick={() => void handleOpenPicker()}
                  title="افزودن آهنگ"
                  aria-label="افزودن آهنگ"
                  className="w-8 h-8 rounded-lg text-neutral-600 dark:text-neutral-300 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Bottom Row: Clean Seek Timeline + Volume */}
            <div dir="ltr" className="flex items-center gap-4">
              <div className="flex-1 flex items-center gap-2.5 min-w-0">
                <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 tabular-nums shrink-0">
                  {formatAudioTime(clampedCurrent)}
                </span>

                <div className="relative flex-1 h-5 flex items-center group">
                  <div className="w-full h-1.5 rounded-full bg-neutral-200/80 dark:bg-neutral-800 overflow-hidden">
                    <div
                      className="h-full bg-neutral-900 dark:bg-white rounded-full transition-[width] duration-150"
                      style={{ width: `${progressRatio * 100}%` }}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, effectiveDuration)}
                    step={0.5}
                    value={Math.min(clampedCurrent, Math.max(1, effectiveDuration))}
                    onChange={(e) => pomodoroMusicPlayer.seekTo(Number(e.target.value))}
                    aria-label="موقعیت پخش آهنگ"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>

                <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 tabular-nums shrink-0">
                  {formatAudioTime(effectiveDuration)}
                </span>
              </div>

              <div className="hidden sm:flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    pomodoroMusicPlayer.setVolume(player.volume > 0 ? 0 : 0.75)
                  }
                  title={player.volume > 0 ? 'قطع صدا' : 'وصل صدا'}
                  aria-label={player.volume > 0 ? 'قطع صدا' : 'وصل صدا'}
                  className="text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer transition-colors shrink-0"
                >
                  {player.volume > 0 ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={player.volume}
                  onChange={(e) => pomodoroMusicPlayer.setVolume(Number(e.target.value))}
                  aria-label="بلندی صدای موزیک"
                  className="w-20 h-1.5 accent-neutral-900 dark:accent-white cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Collapsible Tracklist Drawer */}
          {isPlaylistOpen && (
            <div className="border-t border-neutral-100 dark:border-neutral-800">
              <div className="md:hidden px-5 py-2 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
                <span>حالت پخش</span>
                <div dir="ltr" className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => pomodoroMusicPlayer.toggleShuffle()}
                    aria-label="پخش تصادفی"
                    aria-pressed={player.shuffle}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                      player.shuffle
                        ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                        : 'text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => pomodoroMusicPlayer.toggleRepeatMode()}
                    aria-label="تکرار"
                    className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                      player.repeatMode === 'one'
                        ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                        : 'text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {player.repeatMode === 'one' ? (
                      <Repeat1 className="w-3.5 h-3.5" />
                    ) : (
                      <Repeat className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      pomodoroMusicPlayer.setVolume(player.volume > 0 ? 0 : 0.75)
                    }
                    aria-label={player.volume > 0 ? 'قطع صدا' : 'وصل صدا'}
                    className="sm:hidden w-7 h-7 rounded-lg text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center cursor-pointer"
                  >
                    {player.volume > 0 ? (
                      <Volume2 className="w-3.5 h-3.5" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="max-h-48 overflow-y-auto divide-y divide-neutral-100/80 dark:divide-neutral-800/70 custom-column-scroll">
                {player.tracks.map((track) => {
                  const isSelected = track.id === activeTrack?.id;
                  const isTrackPlaying = isSelected && player.isPlaying;
                  return (
                    <div
                      key={track.id}
                      className={`flex items-center gap-3 px-5 sm:px-6 py-2.5 transition-colors ${
                        isSelected
                          ? 'bg-neutral-50 dark:bg-neutral-800/60'
                          : 'hover:bg-neutral-50/70 dark:hover:bg-neutral-800/30'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (isSelected) {
                            void pomodoroMusicPlayer.togglePlay();
                          } else {
                            void pomodoroMusicPlayer.playTrack(track.id, true);
                          }
                        }}
                        className="flex-1 min-w-0 flex items-center gap-2.5 text-right cursor-pointer group"
                      >
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                            isTrackPlaying
                              ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                              : isSelected
                              ? 'bg-neutral-200 dark:bg-neutral-700 text-neutral-900 dark:text-white'
                              : 'text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white'
                          }`}
                        >
                          {isTrackPlaying ? (
                            <Pause className="w-3.5 h-3.5 fill-current" />
                          ) : (
                            <Play className="w-3.5 h-3.5 fill-current" />
                          )}
                        </span>
                        <span
                          className={`text-xs truncate flex-1 min-w-0 ${
                            isSelected
                              ? 'font-bold text-neutral-950 dark:text-white'
                              : 'font-medium text-neutral-700 dark:text-neutral-300 group-hover:text-neutral-950 dark:group-hover:text-white'
                          }`}
                        >
                          {track.name}
                        </span>
                        <span className="text-[11px] font-mono text-neutral-400 dark:text-neutral-500 tabular-nums shrink-0">
                          {track.duration > 0 ? formatAudioTime(track.duration) : '--:--'}
                        </span>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setRenameDraft(track.name);
                            setTrackPendingRename(track);
                          }}
                          title="ویرایش نام آهنگ"
                          aria-label={`ویرایش نام ${track.name}`}
                          className="w-7 h-7 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setTrackPendingDelete(track);
                          }}
                          title="حذف شورتکات"
                          aria-label={`حذف ${track.name}`}
                          className="w-7 h-7 rounded-lg text-neutral-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* Slim Error Banner */}
      {player.errorMessage && (
        <div className="border-t border-amber-200/70 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 px-5 sm:px-6 py-2 flex items-center justify-between gap-2 text-[11px] font-medium text-amber-800 dark:text-amber-300">
          <span className="truncate">{player.errorMessage}</span>
          <button
            type="button"
            onClick={() => void handleOpenPicker(true)}
            className="px-2.5 py-1 rounded-lg bg-amber-900/10 dark:bg-amber-300/15 hover:bg-amber-900/20 font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Link2 className="w-3 h-3" />
            <span>اتصال دوباره</span>
          </button>
        </div>
      )}
      {/* Delete Music Shortcut Confirmation Modal */}
      {trackPendingDelete && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black/50 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200"
          dir="rtl"
          onClick={() => setTrackPendingDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-music-shortcut-title"
            className="bg-white dark:bg-neutral-900 dark:border dark:border-neutral-800 rounded-3xl max-w-sm w-full p-6 shadow-[0_24px_60px_-8px_rgba(0,0,0,0.28)] dark:shadow-[0_24px_60px_-8px_rgba(0,0,0,0.75)] space-y-4 animate-ios-modal text-center my-auto shrink-0"
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto shadow-xs">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3
                id="delete-music-shortcut-title"
                className="text-base font-bold text-neutral-900 dark:text-neutral-100"
              >
                حذف آهنگ از لیست
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 leading-relaxed">
                آیا از حذف شورتکات{' '}
                <span className="font-bold text-neutral-800 dark:text-neutral-200">
                  «{trackPendingDelete.name}»
                </span>{' '}
                از لیست پخش اطمینان دارید؟ فایل اصلی روی سیستم شما حذف نمی‌شود.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTrackPendingDelete(null)}
                className="flex-1 py-2 text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-xl cursor-pointer ios-spring-btn"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetId = trackPendingDelete.id;
                  setTrackPendingDelete(null);
                  void pomodoroMusicPlayer.removeTrack(targetId);
                }}
                className="flex-1 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-md cursor-pointer ios-spring-btn flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>بله، حذف شود</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
      {/* Rename Music Track Modal */}
      {trackPendingRename && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black/50 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200"
          dir="rtl"
          onClick={() => setTrackPendingRename(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const trimmed = renameDraft.trim();
              if (!trimmed) return;
              const targetId = trackPendingRename.id;
              setTrackPendingRename(null);
              void pomodoroMusicPlayer.renameTrack(targetId, trimmed);
            }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="rename-music-track-title"
            className="bg-white dark:bg-neutral-900 dark:border dark:border-neutral-800 rounded-3xl max-w-sm w-full p-6 shadow-[0_24px_60px_-8px_rgba(0,0,0,0.28)] dark:shadow-[0_24px_60px_-8px_rgba(0,0,0,0.75)] space-y-4 animate-ios-modal my-auto shrink-0"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 flex items-center justify-center shrink-0">
                <Pencil className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <h3
                  id="rename-music-track-title"
                  className="text-base font-bold text-neutral-900 dark:text-neutral-100"
                >
                  ویرایش نام آهنگ
                </h3>
                <p className="text-[11px] text-neutral-400 dark:text-neutral-500 truncate mt-0.5">
                  فایل: {trackPendingRename.fileName}
                </p>
              </div>
            </div>

            <div>
              <input
                type="text"
                autoFocus
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                placeholder="نام دلخواه برای آهنگ..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200/80 dark:border-neutral-700 text-sm font-medium text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-900/20 dark:focus:ring-white/20"
              />
            </div>

            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setTrackPendingRename(null)}
                className="flex-1 py-2 text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-xl cursor-pointer ios-spring-btn"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={!renameDraft.trim()}
                className="flex-1 py-2 text-xs font-bold text-white dark:text-neutral-950 bg-neutral-900 dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 disabled:opacity-50 rounded-xl shadow-md cursor-pointer ios-spring-btn"
              >
                ذخیره نام
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}
    </section>
  );
});

