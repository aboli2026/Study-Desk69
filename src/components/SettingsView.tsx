import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Sun,
  Moon,
  Eye,
  Sliders,
  Volume2,
  Bell,
  Check,
  RotateCcw,
  X,
  MousePointer,
  PenTool,
  Highlighter,
  Ruler,
  Eraser,
  StickyNote,
  Download,
  ShieldCheck,
  Edit3,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Layers,
  FileCheck,
  ChevronLeft,
  Sparkles,
} from 'lucide-react';
import {
  EyeComfortSettings,
  PomodoroSettings,
  PomodoroSound,
  ToolShortcuts,
  CapsulePosition,
  PerformanceSettings,
  DEFAULT_PERFORMANCE_SETTINGS,
} from '../types';
import { AppleCapsuleSlider } from './AppleCapsuleSlider';
import { FlatHandIcon } from './FlatHandIcon';
import { playMinimalPomodoroSound } from '../utils/pomodoroAudio';
import {
  downloadFullWorkspaceBackupFile,
  inspectBackupFile,
  restoreFullWorkspaceBackup,
  formatBytes,
  BackupInspectionResult,
} from '../utils/backupService';
import { getAllStudyFiles } from '../utils/fileStorage';
import {
  DEFAULT_SHORTCUTS,
  SHORTCUT_STORAGE_KEY,
  TOOL_SHORTCUT_LABELS,
  normalizeShortcutKey,
  isAssignableShortcutEvent,
  formatShortcutLabel,
  sanitizeShortcuts,
  getDuplicateShortcutsInfo,
} from '../utils/shortcuts';
import { showAppToast } from '../utils/appToast';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  eyeComfortSettings: EyeComfortSettings;
  onUpdateEyeComfortSettings: (newSettings: EyeComfortSettings) => void;
  pomodoroSettings?: PomodoroSettings;
  onUpdatePomodoroSettings?: (newSettings: PomodoroSettings) => void;
  shortcuts?: ToolShortcuts;
  onUpdateShortcuts?: (newShortcuts: ToolShortcuts) => void;
  onResetShortcuts?: () => void;
  capsulePosition?: CapsulePosition;
  onUpdateCapsulePosition?: (newPos: CapsulePosition) => void;
  studyFilesCount?: number;
  stickyNotesCount?: number;
  notesCount?: number;
  sessionsCount?: number;
  onClearSessions?: () => void;
  isModal?: boolean;
  onClose?: () => void;
  fileName?: string;
  onDataRestored?: () => Promise<void> | void;
  performanceSettings?: PerformanceSettings;
  onUpdatePerformanceSettings?: (newSettings: PerformanceSettings) => void;
}

const DEFAULT_POMODORO: PomodoroSettings = {
  focusDuration: 25,
  shortBreakDuration: 5,
  longBreakDuration: 15,
  roundsBeforeLongBreak: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
  soundType: 'crystal',
  soundVolume: 0.65,
  browserNotifications: true,
};

const SolidSunIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="4.75" />
    <rect x="11" y="1.75" width="2" height="3.25" rx="1" />
    <rect x="11" y="19" width="2" height="3.25" rx="1" />
    <rect x="1.75" y="11" width="3.25" height="2" rx="1" />
    <rect x="19" y="11" width="3.25" height="2" rx="1" />
    <rect x="11" y="1.75" width="2" height="3.25" rx="1" transform="rotate(45 12 12)" />
    <rect x="11" y="1.75" width="2" height="3.25" rx="1" transform="rotate(135 12 12)" />
    <rect x="11" y="1.75" width="2" height="3.25" rx="1" transform="rotate(225 12 12)" />
    <rect x="11" y="1.75" width="2" height="3.25" rx="1" transform="rotate(315 12 12)" />
  </svg>
);

const SolidPenIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M21.731 2.269a2.625 2.625 0 0 0-3.712 0l-1.157 1.157 3.712 3.712 1.157-1.157a2.625 2.625 0 0 0 0-3.712ZM19.513 8.199l-3.712-3.712-12.15 12.15a5.25 5.25 0 0 0-1.32 2.214l-.8 2.685a.75.75 0 0 0 .933.933l2.685-.8a5.25 5.25 0 0 0 2.214-1.32L19.513 8.2Z" />
  </svg>
);

const SolidTimerIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M9.25 1.5h5.5a.85.85 0 0 1 0 1.7h-5.5a.85.85 0 0 1 0-1.7Z" />
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 4.5a8.75 8.75 0 1 0 0 17.5 8.75 8.75 0 0 0 0-17.5Zm.8 4.1a.8.8 0 0 0-1.6 0v4.65c0 .442.358.8.8.8h3.65a.8.8 0 0 0 0-1.6H12.8V8.6Z"
    />
  </svg>
);

const SolidKeyboardIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M4.5 5A2.5 2.5 0 0 0 2 7.5v9A2.5 2.5 0 0 0 4.5 19h15a2.5 2.5 0 0 0 2.5-2.5v-9A2.5 2.5 0 0 0 19.5 5h-15ZM5 8.25h2v1.8H5v-1.8Zm4 0h2v1.8H9v-1.8Zm4 0h2v1.8h-2v-1.8Zm4 0h2v1.8h-2v-1.8ZM5 11.35h2v1.8H5v-1.8Zm4 0h2v1.8H9v-1.8Zm4 0h2v1.8h-2v-1.8Zm4 0h2v1.8h-2v-1.8ZM5 14.45h2.5v1.8H5v-1.8Zm3.75 0h6.5v1.8h-6.5v-1.8Zm7.75 0H19v1.8h-2.5v-1.8Z"
    />
  </svg>
);

const SolidStorageIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <ellipse cx="12" cy="6" rx="8.5" ry="3.2" />
    <path d="M3.5 7.85A8.5 3.2 0 0 0 20.5 7.85V11.6A8.5 3.2 0 0 1 3.5 11.6Z" />
    <path d="M3.5 13.45A8.5 3.2 0 0 0 20.5 13.45V17.2A8.5 3.2 0 0 1 3.5 17.2Z" />
  </svg>
);

const SolidBoltIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M13.5 2.25a.75.75 0 0 0-1.36-.43l-8 11.5A.75.75 0 0 0 4.75 14.5H11l-.5 7.25a.75.75 0 0 0 1.36.43l8-11.5A.75.75 0 0 0 19.25 9.5H13l.5-7.25Z" />
  </svg>
);

type SettingsCategory =
  | 'all'
  | 'display'
  | 'tools'
  | 'pomodoro'
  | 'shortcuts'
  | 'storage'
  | 'performance';

const SettingsViewComponent: React.FC<SettingsViewProps> = ({
  eyeComfortSettings,
  onUpdateEyeComfortSettings,
  pomodoroSettings,
  onUpdatePomodoroSettings,
  shortcuts,
  onUpdateShortcuts,
  onResetShortcuts,
  capsulePosition,
  onUpdateCapsulePosition,
  studyFilesCount = 0,
  stickyNotesCount,
  notesCount = 0,
  sessionsCount = 0,
  isModal = false,
  onClose,
  fileName,
  onDataRestored,
  performanceSettings,
  onUpdatePerformanceSettings,
}) => {
  const [activeCategory, setActiveCategory] = useState<SettingsCategory>('all');
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [editingShortcut, setEditingShortcut] = useState<keyof ToolShortcuts | null>(null);

  // Full Backup & Restore state
  const [isExportingFullBackup, setIsExportingFullBackup] = useState(false);
  const [exportProgressText, setExportProgressText] = useState('');
  const [exportSuccessInfo, setExportSuccessInfo] = useState<{
    fileName: string;
    sizeBytes: number;
    filesCount: number;
    stickyNotesCount: number;
  } | null>(null);

  // Restore states & modal
  const [inspectModalOpen, setInspectModalOpen] = useState(false);
  const [inspectionResult, setInspectionResult] = useState<BackupInspectionResult | null>(null);
  const [selectedBackupFiles, setSelectedBackupFiles] = useState<File[]>([]);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const restoreIncludeSettings = true;
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreProgressText, setRestoreProgressText] = useState('');
  const [restoreSuccessStats, setRestoreSuccessStats] = useState<{
    filesRestored: number;
    stickyNotesRestored: number;
    notesRestored: number;
    sessionsRestored: number;
  } | null>(null);
  const [totalStickyNotesCount, setTotalStickyNotesCount] = useState<number>(stickyNotesCount ?? 0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Escape handler for confirmation modals
  useEffect(() => {
    if (!showResetConfirm && !inspectModalOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showResetConfirm) {
        setShowResetConfirm(false);
      } else if (inspectModalOpen && !isRestoring) {
        setInspectModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [showResetConfirm, inspectModalOpen, isRestoring]);

  // Automatically count sticky notes across all files (skip heavy IDB scan if caller provides precomputed count)
  useEffect(() => {
    if (typeof stickyNotesCount === 'number') {
      setTotalStickyNotesCount(stickyNotesCount);
      return;
    }
    let isCancelled = false;
    getAllStudyFiles().then((files) => {
      if (isCancelled) return;
      const count = files.reduce((acc, f) => acc + (f.stickyNotes?.length || 0), 0);
      setTotalStickyNotesCount(count);
    });
    return () => {
      isCancelled = true;
    };
  }, [studyFilesCount, stickyNotesCount]);

  const handleDownloadFullBackup = async () => {
    if (isExportingFullBackup) return;
    setIsExportingFullBackup(true);
    setExportProgressText('در حال آماده‌سازی فایل‌ها...');
    setExportSuccessInfo(null);
    try {
      const result = await downloadFullWorkspaceBackupFile((status) => {
        setExportProgressText(status);
      });
      setExportSuccessInfo({
        fileName: result.fileName,
        sizeBytes: result.sizeBytes,
        filesCount: result.stats.filesCount,
        stickyNotesCount: result.stats.stickyNotesCount,
      });
    } catch (err: any) {
      console.error('Failed to create full workspace backup:', err);
      showAppToast('خطا در تهیه نسخه پشتیبان کامل: ' + (err?.message || 'لطفاً دوباره تلاش کنید.'), 'error');
    } finally {
      setIsExportingFullBackup(false);
      setExportProgressText('');
    }
  };

  const handleFileSelectedForRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setSelectedBackupFiles(files);
    try {
      const inspections = await Promise.all(files.map((f) => inspectBackupFile(f)));
      const validInspections = inspections.filter((ins) => ins.isValid);
      if (validInspections.length === 0) {
        setInspectionResult(inspections[0]);
      } else {
        const aggregated: BackupInspectionResult = {
          isValid: true,
          version: validInspections[0].version,
          exportedAt: validInspections[0].exportedAt,
          stats: {
            filesCount: validInspections.reduce((acc, i) => acc + i.stats.filesCount, 0),
            stickyNotesCount: validInspections.reduce((acc, i) => acc + i.stats.stickyNotesCount, 0),
            notesCount: validInspections.reduce((acc, i) => acc + i.stats.notesCount, 0),
            sessionsCount: validInspections.reduce((acc, i) => acc + i.stats.sessionsCount, 0),
            totalSizeBytes: validInspections.reduce((acc, i) => acc + i.stats.totalSizeBytes, 0),
          },
          filesPreview: validInspections.flatMap((i) => i.filesPreview),
        };
        setInspectionResult(aggregated);
      }
      setInspectModalOpen(true);
    } catch (err: any) {
      showAppToast('خطا در ارزیابی فایل پشتیبان JSON: ' + (err?.message || 'قالب نامعتبر است.'), 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleExecuteRestore = async () => {
    if (selectedBackupFiles.length === 0 || !inspectionResult?.isValid) return;
    setIsRestoring(true);
    setRestoreProgressText('در حال آماده‌سازی بازیابی...');
    try {
      const totalStats = {
        filesRestored: 0,
        stickyNotesRestored: 0,
        notesRestored: 0,
        sessionsRestored: 0,
      };
      for (let i = 0; i < selectedBackupFiles.length; i++) {
        const file = selectedBackupFiles[i];
        const modeForFile: 'merge' | 'replace' =
          i === 0 ? restoreMode : 'merge';
        const stats = await restoreFullWorkspaceBackup(
          file,
          {
            mode: modeForFile,
            restoreSettings: restoreIncludeSettings,
          },
          (status) => {
            const prefix = selectedBackupFiles.length > 1 ? `[فایل ${i + 1} از ${selectedBackupFiles.length}] ` : '';
            setRestoreProgressText(`${prefix}${status}`);
          }
        );
        totalStats.filesRestored += stats.filesRestored;
        totalStats.stickyNotesRestored += stats.stickyNotesRestored;
        if (stats.notesRestored > 0) {
          totalStats.notesRestored = Math.max(totalStats.notesRestored, stats.notesRestored);
        }
        if (stats.sessionsRestored > 0) {
          totalStats.sessionsRestored = Math.max(totalStats.sessionsRestored, stats.sessionsRestored);
        }
      }
      setRestoreSuccessStats(totalStats);
      setInspectModalOpen(false);
      if (onDataRestored) {
        await onDataRestored();
      }
      const updatedFiles = await getAllStudyFiles();
      setTotalStickyNotesCount(
        updatedFiles.reduce((acc, f) => acc + (f.stickyNotes?.length || 0), 0)
      );
    } catch (err: any) {
      console.error('Failed to restore backup:', err);
      showAppToast('خطا در بازیابی اطلاعات: ' + (err?.message || 'فایل JSON نامعتبر یا خراب است.'), 'error');
    } finally {
      setIsRestoring(false);
      setRestoreProgressText('');
    }
  };

  // Capsule Position State
  const [capsulePos, setCapsulePos] = useState<CapsulePosition>(() => {
    if (capsulePosition) return capsulePosition;
    try {
      const saved = localStorage.getItem('study_capsule_position');
      if (saved) return saved as CapsulePosition;
    } catch {}
    return 'bottom-center';
  });

  useEffect(() => {
    if (capsulePosition) {
      setCapsulePos(capsulePosition);
    }
  }, [capsulePosition]);

  const handleSelectCapsulePos = (pos: CapsulePosition) => {
    setCapsulePos(pos);
    try {
      localStorage.setItem('study_capsule_position', pos);
    } catch {}
    if (onUpdateCapsulePosition) {
      onUpdateCapsulePosition(pos);
    }
  };

  // Self-sufficient Shortcuts state: always populated, active and persisted
  const [localShortcuts, setLocalShortcuts] = useState<ToolShortcuts>(() => {
    if (shortcuts) return sanitizeShortcuts(shortcuts);
    try {
      const saved = localStorage.getItem(SHORTCUT_STORAGE_KEY);
      if (saved) return sanitizeShortcuts(JSON.parse(saved));
    } catch {}
    return DEFAULT_SHORTCUTS;
  });

  useEffect(() => {
    if (shortcuts) {
      setLocalShortcuts(sanitizeShortcuts(shortcuts));
    }
  }, [shortcuts]);

  const activeShortcuts = useMemo(
    () => sanitizeShortcuts(shortcuts || localShortcuts),
    [shortcuts, localShortcuts]
  );

  const duplicateInfo = useMemo(
    () => getDuplicateShortcutsInfo(activeShortcuts),
    [activeShortcuts]
  );

  const handleSaveShortcuts = (newShortcuts: ToolShortcuts) => {
    setLocalShortcuts(newShortcuts);
    try {
      localStorage.setItem(SHORTCUT_STORAGE_KEY, JSON.stringify(newShortcuts));
    } catch {}
    if (onUpdateShortcuts) {
      onUpdateShortcuts(newShortcuts);
    }
  };

  const handleResetShortcutsInternal = () => {
    handleSaveShortcuts(DEFAULT_SHORTCUTS);
    if (onResetShortcuts) {
      onResetShortcuts();
    }
  };

  // Self-sufficient Pomodoro state: always populated and active
  const [localPomodoro, setLocalPomodoro] = useState<PomodoroSettings>(() => {
    if (pomodoroSettings) return pomodoroSettings;
    try {
      const saved = localStorage.getItem('pomodoro_settings');
      if (saved) return { ...DEFAULT_POMODORO, ...JSON.parse(saved) };
    } catch {}
    return DEFAULT_POMODORO;
  });

  useEffect(() => {
    if (pomodoroSettings) {
      setLocalPomodoro(pomodoroSettings);
    }
  }, [pomodoroSettings]);

  const handleSavePomodoro = (newSettings: PomodoroSettings) => {
    setLocalPomodoro(newSettings);
    try {
      localStorage.setItem('pomodoro_settings', JSON.stringify(newSettings));
    } catch {}
    if (onUpdatePomodoroSettings) {
      onUpdatePomodoroSettings(newSettings);
    }
  };

  // Tool preferences (persisted in localStorage)
  const [autoStraighten, setAutoStraighten] = useState<boolean>(() => {
    return localStorage.getItem('study_pref_straighten') !== 'false';
  });
  const [rulerLock90, setRulerLock90] = useState<boolean>(() => {
    return localStorage.getItem('study_pref_ruler90') !== 'false';
  });
  const [autoSaveOnExit, setAutoSaveOnExit] = useState<boolean>(() => {
    return localStorage.getItem('study_pref_autosave') !== 'false';
  });

  const handleToggleAutoStraighten = (val: boolean) => {
    setAutoStraighten(val);
    localStorage.setItem('study_pref_straighten', String(val));
  };

  const handleToggleRulerLock90 = (val: boolean) => {
    setRulerLock90(val);
    localStorage.setItem('study_pref_ruler90', String(val));
  };

  const handleToggleAutoSave = (val: boolean) => {
    setAutoSaveOnExit(val);
    localStorage.setItem('study_pref_autosave', String(val));
  };

  // Dark Mode toggle state (persisted in localStorage, synced with <html>.dark)
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('study_dark_mode') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const syncDark = () => {
      try {
        setIsDarkMode(localStorage.getItem('study_dark_mode') === 'true');
      } catch {}
    };
    window.addEventListener('study_dark_mode_changed', syncDark);
    window.addEventListener('storage', syncDark);
    return () => {
      window.removeEventListener('study_dark_mode_changed', syncDark);
      window.removeEventListener('storage', syncDark);
    };
  }, []);

  const handleToggleDarkMode = (enabled: boolean) => {
    setIsDarkMode(enabled);
    try {
      localStorage.setItem('study_dark_mode', String(enabled));
    } catch {}
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', enabled);
    }
    window.dispatchEvent(new Event('study_dark_mode_changed'));
  };

  // Performance / Lightweight Mode state (always synced with App.tsx & localStorage)
  const [localPerformance, setLocalPerformance] = useState<PerformanceSettings>(() => {
    if (performanceSettings) return performanceSettings;
    try {
      const saved = localStorage.getItem('study_performance_settings');
      if (saved) return { ...DEFAULT_PERFORMANCE_SETTINGS, ...JSON.parse(saved) };
    } catch {}
    return DEFAULT_PERFORMANCE_SETTINGS;
  });

  useEffect(() => {
    if (performanceSettings) {
      setLocalPerformance(performanceSettings);
    }
  }, [performanceSettings]);

  const activePerformance = performanceSettings || localPerformance;
  const isLightweightMode = Boolean(
    activePerformance.ecoMode || activePerformance.reduceAnimations
  );

  const handleToggleLightweightMode = (enabled: boolean) => {
    const next: PerformanceSettings = {
      ...activePerformance,
      ecoMode: enabled,
      reduceAnimations: enabled,
      renderQuality: enabled ? 'eco' : 'balanced',
      virtualization: true,
      simplifyStrokes: true,
      hardwareAcceleration: !enabled,
    };
    setLocalPerformance(next);
    try {
      localStorage.setItem('study_performance_settings', JSON.stringify(next));
    } catch {}
    if (typeof document !== 'undefined') {
      if (enabled) {
        document.documentElement.setAttribute('data-eco-mode', 'true');
        document.documentElement.classList.add('eco-mode');
      } else {
        document.documentElement.removeAttribute('data-eco-mode');
        document.documentElement.classList.remove('eco-mode');
      }
    }
    if (onUpdatePerformanceSettings) {
      onUpdatePerformanceSettings(next);
    }
    showAppToast(
      enabled
        ? 'حالت بهینه فعال شد — انیمیشن‌ها و افکت‌های سنگین غیرفعال شدند'
        : 'حالت بهینه غیرفعال شد',
      'success'
    );
  };

  // Factory reset
  const handleFactoryReset = () => {
    onUpdateEyeComfortSettings({
      brightness: 100,
      colorMode: 'normal',
      warmth: 50,
    });
    handleSavePomodoro(DEFAULT_POMODORO);
    handleResetShortcutsInternal();
    handleToggleLightweightMode(false);
    setAutoStraighten(true);
    setRulerLock90(true);
    setAutoSaveOnExit(true);
    localStorage.removeItem('study_pref_straighten');
    localStorage.removeItem('study_pref_ruler90');
    localStorage.removeItem('study_pref_autosave');
    setShowResetConfirm(false);
    showAppToast('تنظیمات به حالت پیش‌فرض بازگردانی شد', 'success');
  };

  // Shortcut key assignment via window capture phase
  useEffect(() => {
    if (!editingShortcut) return;

    const handleWindowKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      if (e.key === 'Escape') {
        setEditingShortcut(null);
        return;
      }

      if (!isAssignableShortcutEvent(e)) {
        return;
      }

      const assignedKey = normalizeShortcutKey(e);
      if (!assignedKey) return;

      handleSaveShortcuts({
        ...activeShortcuts,
        [editingShortcut]: assignedKey,
      });
      setEditingShortcut(null);
    };

    window.addEventListener('keydown', handleWindowKeyDown, true);
    return () => window.removeEventListener('keydown', handleWindowKeyDown, true);
  }, [editingShortcut, activeShortcuts]);

  // Apple UISwitch Toggle
  const AppleToggle = ({
    checked,
    onChange,
    disabled = false,
  }: {
    checked: boolean;
    onChange: (val: boolean) => void;
    disabled?: boolean;
  }) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full p-0.5 transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 dark:focus-visible:ring-neutral-200 ${
        checked ? 'bg-[#34C759]' : 'bg-neutral-200 dark:bg-neutral-700'
      } ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none inline-block h-6 w-6 rounded-full bg-white shadow-md transform transition-transform duration-200 ease-in-out ${
          checked ? '-translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );

  // Live preview calculations for display tab
  let previewBg = 'bg-white text-neutral-900 border-neutral-200/90';
  let previewHighlight = 'bg-neutral-100/90 text-neutral-800 border border-neutral-200/80';
  let previewMuted = 'text-neutral-500';
  let previewDivider = 'border-neutral-100';

  if (eyeComfortSettings.colorMode === 'yellow') {
    previewBg = 'bg-[#faf2df] text-amber-950 border-amber-300/70';
    previewHighlight = 'bg-amber-200/70 text-amber-950 border border-amber-300/80';
    previewMuted = 'text-amber-900/75';
    previewDivider = 'border-amber-200/70';
  } else if (eyeComfortSettings.colorMode === 'dark-gray') {
    previewBg = 'bg-[#18181b] text-neutral-100 border-neutral-700/80';
    previewHighlight = 'bg-neutral-800/90 text-neutral-200 border border-neutral-700';
    previewMuted = 'text-neutral-400';
    previewDivider = 'border-neutral-800';
  }

  const showSection = (id: Exclude<SettingsCategory, 'all'>) =>
    activeCategory === 'all' || activeCategory === id;

  const categories: Array<{
    id: SettingsCategory;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
    accentClass: string;
    activeIconClass: string;
    statusText?: string;
  }> = [
    {
      id: 'all',
      label: 'همه تنظیمات',
      subtitle: 'نمای کامل و یکجا',
      icon: <Layers className="w-4 h-4" />,
      accentClass:
        'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300',
      activeIconClass:
        'bg-white/15 dark:bg-neutral-900/12 text-white dark:text-neutral-950',
    },
    {
      id: 'display',
      label: 'نمایشگر و چشم',
      subtitle: isDarkMode ? 'حالت تاریک فعال' : 'حالت روشن',
      icon: <SolidSunIcon className="w-4 h-4" />,
      accentClass:
        'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',
      activeIconClass:
        'bg-white/15 dark:bg-neutral-900/12 text-amber-300 dark:text-amber-600',
    },
    {
      id: 'tools',
      label: 'ابزارها و قلم',
      subtitle: 'کپسول و نشانه‌گذاری',
      icon: <SolidPenIcon className="w-4 h-4" />,
      accentClass:
        'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400',
      activeIconClass:
        'bg-white/15 dark:bg-neutral-900/12 text-sky-300 dark:text-sky-600',
    },
    {
      id: 'pomodoro',
      label: 'پومودورو و صدا',
      subtitle: `${localPomodoro.focusDuration} دقیقه تمرکز`,
      icon: <SolidTimerIcon className="w-4 h-4" />,
      accentClass:
        'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400',
      activeIconClass:
        'bg-white/15 dark:bg-neutral-900/12 text-rose-300 dark:text-rose-600',
    },
    {
      id: 'shortcuts',
      label: 'کلیدهای میانبر',
      subtitle: duplicateInfo.hasDuplicates ? 'دارای کلید تکراری' : '۸ کلید اختصاصی',
      icon: <SolidKeyboardIcon className="w-4 h-4" />,
      accentClass:
        'bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400',
      activeIconClass:
        'bg-white/15 dark:bg-neutral-900/12 text-violet-300 dark:text-violet-600',
      statusText: duplicateInfo.hasDuplicates ? 'تداخل' : undefined,
    },
    {
      id: 'storage',
      label: 'حافظه و پشتیبان',
      subtitle: `${studyFilesCount} فایل · ${totalStickyNotesCount} نوت`,
      icon: <SolidStorageIcon className="w-4 h-4" />,
      accentClass:
        'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
      activeIconClass:
        'bg-white/15 dark:bg-neutral-900/12 text-emerald-300 dark:text-emerald-600',
    },
    {
      id: 'performance',
      label: 'عملکرد بهینه',
      subtitle: isLightweightMode ? 'حالت سبک فعال' : 'حالت استاندارد',
      icon: <SolidBoltIcon className="w-4 h-4" />,
      accentClass:
        'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300',
      activeIconClass:
        'bg-white/15 dark:bg-neutral-900/12 text-emerald-300 dark:text-emerald-600',
    },
  ];

  const renderAllSettingsSections = () => (
    <div className="space-y-6 pb-4">
      {/* Hidden File Input for Restore */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelectedForRestore}
        accept=".json,application/json,.studybackup"
        multiple
        className="hidden"
      />

      {/* Section 1: نمایشگر و راحتی چشم */}
      {showSection('display') && (
        <section className="space-y-3">
          <div className="px-1 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200/70 dark:border-amber-800/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 shadow-2xs">
                <SolidSunIcon className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-neutral-950 dark:text-neutral-50 tracking-tight">
                  نمایشگر و راحتی چشم
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
                  نور صفحه، رنگ بهینه کاغذ و فیلترهای ضد خستگی چشم
                </p>
              </div>
            </div>
            <span className="hidden sm:inline text-[11px] font-semibold text-neutral-400 dark:text-neutral-500 tabular-nums shrink-0">
              {isDarkMode ? 'تم تیره' : 'تم روشن'} · {eyeComfortSettings.brightness}%
            </span>
          </div>

          <div className="bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-3xl shadow-[0_12px_32px_-8px_rgba(0,0,0,0.06),0_2px_8px_-2px_rgba(0,0,0,0.03)] dark:shadow-[0_12px_32px_-8px_rgba(0,0,0,0.45)] overflow-hidden divide-y divide-neutral-100 dark:divide-neutral-800/90">
            {/* Appearance Theme Segmented Switch */}
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 flex items-center justify-center shrink-0">
                  {isDarkMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                </div>
                <div className="min-w-0">
                  <span className="text-xs sm:text-[13px] font-bold text-neutral-900 dark:text-neutral-100 block">
                    پوسته ظاهری محیط برنامه
                  </span>
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mt-0.5">
                    انتخاب تم روشن روز یا تم تیره برای مطالعه در نور کم
                  </span>
                </div>
              </div>

              <div
                role="group"
                aria-label="انتخاب پوسته ظاهری"
                className="inline-grid grid-cols-2 items-center gap-1 p-1 bg-neutral-100/90 dark:bg-neutral-800/90 border border-neutral-200/70 dark:border-neutral-700/70 rounded-2xl shrink-0 self-start sm:self-center"
              >
                <button
                  type="button"
                  aria-pressed={!isDarkMode}
                  onClick={() => handleToggleDarkMode(false)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
                    !isDarkMode
                      ? 'bg-white text-neutral-950 shadow-xs'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5 shrink-0" />
                  <span>روشن</span>
                </button>
                <button
                  type="button"
                  aria-pressed={isDarkMode}
                  onClick={() => handleToggleDarkMode(true)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
                    isDarkMode
                      ? 'bg-neutral-950 text-white shadow-xs'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5 shrink-0" />
                  <span>تیره</span>
                </button>
              </div>
            </div>

            {/* Paper color modes */}
            <div className="p-4 sm:p-5 space-y-3.5">
              <div>
                <span className="text-xs sm:text-[13px] font-bold text-neutral-900 dark:text-neutral-100 block">
                  رنگ و پس‌زمینه صفحات جزوه
                </span>
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mt-0.5">
                  انتخاب رنگ کاغذ متناسب با روشنایی محیط اطراف
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Mode 1: Normal White */}
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEyeComfortSettings({
                      ...eyeComfortSettings,
                      colorMode: 'normal',
                    })
                  }
                  className={`group relative p-3.5 rounded-2xl text-right cursor-pointer flex sm:flex-col items-center sm:items-stretch justify-between gap-3 transition-all ${
                    eyeComfortSettings.colorMode === 'normal'
                      ? 'ring-2 ring-neutral-900 dark:ring-white bg-neutral-100/85 dark:bg-neutral-800/90 shadow-xs'
                      : 'bg-neutral-50/80 dark:bg-neutral-800/45 hover:bg-neutral-100/80 dark:hover:bg-neutral-800 border border-neutral-200/70 dark:border-neutral-800'
                  }`}
                >
                  <div className="w-16 sm:w-full h-12 rounded-xl bg-white border border-neutral-200/80 shadow-2xs flex flex-col justify-center gap-1.5 px-3 shrink-0">
                    <div className="w-4/5 h-1.5 bg-neutral-300 rounded-full" />
                    <div className="w-3/5 h-1.5 bg-neutral-200 rounded-full" />
                    <div className="w-2/5 h-1 bg-neutral-100 rounded-full" />
                  </div>
                  <div className="flex items-center justify-between gap-2 flex-1 sm:flex-initial">
                    <div>
                      <span className="text-xs font-extrabold text-neutral-900 dark:text-neutral-100 block">
                        سفید روز
                      </span>
                      <span className="text-[10px] text-neutral-500 dark:text-neutral-400 block mt-0.5">
                        روشنایی استاندارد
                      </span>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        eyeComfortSettings.colorMode === 'normal'
                          ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950'
                          : 'bg-neutral-200/80 dark:bg-neutral-700'
                      }`}
                    >
                      {eyeComfortSettings.colorMode === 'normal' && (
                        <Check className="w-3 h-3 stroke-[2.5]" />
                      )}
                    </div>
                  </div>
                </button>

                {/* Mode 2: Yellow Paper */}
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEyeComfortSettings({
                      ...eyeComfortSettings,
                      colorMode: 'yellow',
                    })
                  }
                  className={`group relative p-3.5 rounded-2xl text-right cursor-pointer flex sm:flex-col items-center sm:items-stretch justify-between gap-3 transition-all ${
                    eyeComfortSettings.colorMode === 'yellow'
                      ? 'ring-2 ring-amber-600 dark:ring-amber-400 bg-[#fbf4e1] dark:bg-amber-950/40 shadow-xs'
                      : 'bg-neutral-50/80 dark:bg-neutral-800/45 hover:bg-neutral-100/80 dark:hover:bg-neutral-800 border border-neutral-200/70 dark:border-neutral-800'
                  }`}
                >
                  <div className="w-16 sm:w-full h-12 rounded-xl bg-[#fcf3dc] border border-amber-200/80 shadow-2xs flex flex-col justify-center gap-1.5 px-3 shrink-0">
                    <div className="w-4/5 h-1.5 bg-amber-800/35 rounded-full" />
                    <div className="w-3/5 h-1.5 bg-amber-700/25 rounded-full" />
                    <div className="w-2/5 h-1 bg-amber-600/15 rounded-full" />
                  </div>
                  <div className="flex items-center justify-between gap-2 flex-1 sm:flex-initial">
                    <div>
                      <span className="text-xs font-extrabold text-amber-950 dark:text-amber-200 block">
                        کاغذ کتاب
                      </span>
                      <span className="text-[10px] text-amber-800/75 dark:text-amber-300/80 block mt-0.5">
                        ملایم و ضد خستگی
                      </span>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        eyeComfortSettings.colorMode === 'yellow'
                          ? 'bg-amber-600 dark:bg-amber-400 text-white dark:text-neutral-950'
                          : 'bg-neutral-200/80 dark:bg-neutral-700'
                      }`}
                    >
                      {eyeComfortSettings.colorMode === 'yellow' && (
                        <Check className="w-3 h-3 stroke-[2.5]" />
                      )}
                    </div>
                  </div>
                </button>

                {/* Mode 3: Dark Gray */}
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEyeComfortSettings({
                      ...eyeComfortSettings,
                      colorMode: 'dark-gray',
                    })
                  }
                  className={`group relative p-3.5 rounded-2xl text-right cursor-pointer flex sm:flex-col items-center sm:items-stretch justify-between gap-3 transition-all ${
                    eyeComfortSettings.colorMode === 'dark-gray'
                      ? 'ring-2 ring-neutral-900 dark:ring-white bg-neutral-900 dark:bg-neutral-800 text-white shadow-xs'
                      : 'bg-neutral-50/80 dark:bg-neutral-800/45 hover:bg-neutral-100/80 dark:hover:bg-neutral-800 border border-neutral-200/70 dark:border-neutral-800'
                  }`}
                >
                  <div className="w-16 sm:w-full h-12 rounded-xl bg-[#202024] border border-neutral-700/80 shadow-2xs flex flex-col justify-center gap-1.5 px-3 shrink-0">
                    <div className="w-4/5 h-1.5 bg-neutral-500 rounded-full" />
                    <div className="w-3/5 h-1.5 bg-neutral-600 rounded-full" />
                    <div className="w-2/5 h-1 bg-neutral-700 rounded-full" />
                  </div>
                  <div className="flex items-center justify-between gap-2 flex-1 sm:flex-initial">
                    <div>
                      <span
                        className={`text-xs font-extrabold block ${
                          eyeComfortSettings.colorMode === 'dark-gray'
                            ? 'text-white'
                            : 'text-neutral-900 dark:text-neutral-100'
                        }`}
                      >
                        طوسی شب
                      </span>
                      <span
                        className={`text-[10px] block mt-0.5 ${
                          eyeComfortSettings.colorMode === 'dark-gray'
                            ? 'text-neutral-300'
                            : 'text-neutral-500 dark:text-neutral-400'
                        }`}
                      >
                        تاریک و کم‌تابش
                      </span>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        eyeComfortSettings.colorMode === 'dark-gray'
                          ? 'bg-white text-neutral-900'
                          : 'bg-neutral-200/80 dark:bg-neutral-700'
                      }`}
                    >
                      {eyeComfortSettings.colorMode === 'dark-gray' && (
                        <Check className="w-3 h-3 stroke-[2.5]" />
                      )}
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Brightness Slider */}
            <div className="p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Sun className="w-4 h-4 text-neutral-600 dark:text-neutral-300 shrink-0" />
                  <div>
                    <span className="text-xs sm:text-[13px] font-bold text-neutral-900 dark:text-neutral-100 block">
                      روشنایی نمایشگر و جزوه
                    </span>
                    <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mt-0.5">
                      تنظیم شدت نور متناسب با روشنایی محیط اتاق
                    </span>
                  </div>
                </div>
                <span className="text-sm font-mono font-extrabold text-neutral-900 dark:text-neutral-100 tabular-nums shrink-0">
                  {eyeComfortSettings.brightness}%
                </span>
              </div>

              <AppleCapsuleSlider
                value={Math.min(100, eyeComfortSettings.brightness)}
                min={30}
                max={100}
                step={1}
                onChange={(val) =>
                  onUpdateEyeComfortSettings({
                    ...eyeComfortSettings,
                    brightness: Math.min(100, val),
                  })
                }
                color="neutral"
                unit="%"
                leftIcon={<Sun className="w-4 h-4 text-neutral-400" />}
                rightIcon={<Sun className="w-5 h-5 text-neutral-400" />}
              />
            </div>

            {/* Warmth Slider (Active when Book Paper is chosen) */}
            {eyeComfortSettings.colorMode === 'yellow' && (
              <div className="p-4 sm:p-5 space-y-3 bg-amber-50/35 dark:bg-amber-950/15">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="text-xs sm:text-[13px] font-bold text-neutral-900 dark:text-neutral-100 block">
                      گرمای رنگ زرد کاغذ
                    </span>
                    <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mt-0.5">
                      کاهش نور آبی برای حفظ شادابی چشم و تمرکز پایدار
                    </span>
                  </div>
                  <span className="text-sm font-mono font-extrabold text-amber-800 dark:text-amber-300 tabular-nums shrink-0">
                    {eyeComfortSettings.warmth}%
                  </span>
                </div>

                <AppleCapsuleSlider
                  value={eyeComfortSettings.warmth}
                  min={0}
                  max={100}
                  step={1}
                  onChange={(val) =>
                    onUpdateEyeComfortSettings({
                      ...eyeComfortSettings,
                      warmth: val,
                    })
                  }
                  color="neutral"
                  unit="%"
                />
              </div>
            )}

            {/* Live Reading Mode Preview */}
            <div className="p-4 sm:p-5 space-y-2.5 bg-neutral-50/60 dark:bg-neutral-950/35">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5" />
                  <span>پیش‌نمایش زنده صفحه مطالعه</span>
                </span>
                <span className="text-[11px] font-mono text-neutral-400 dark:text-neutral-500 tabular-nums">
                  {eyeComfortSettings.colorMode === 'yellow'
                    ? `کاغذ کتاب · گرما ${eyeComfortSettings.warmth}%`
                    : eyeComfortSettings.colorMode === 'dark-gray'
                    ? 'طوسی شب'
                    : 'سفید روز'}
                </span>
              </div>
              <div
                className={`relative p-4 rounded-2xl border transition-all overflow-hidden shadow-2xs ${previewBg}`}
                style={
                  eyeComfortSettings.brightness < 100
                    ? { filter: `brightness(${eyeComfortSettings.brightness}%)` }
                    : undefined
                }
              >
                <div className={`flex items-center justify-between text-[11px] font-bold pb-2 mb-2.5 border-b ${previewDivider}`}>
                  <span>فصل اول: ساختار یادگیری و تمرکز عمیق</span>
                  <span className={`text-[10px] font-mono tabular-nums ${previewMuted}`}>1 / 24</span>
                </div>
                <p className="text-[11px] sm:text-xs leading-relaxed mb-2.5">
                  تحقیقات نشان می‌دهد تنظیم بهینه نور صفحه متناسب با روشنایی محیط، خستگی چشم را
                  کاهش داده و بازدهی جلسات مطالعه را افزایش می‌دهد.
                </p>
                <div className={`p-2.5 rounded-xl text-[11px] font-medium ${previewHighlight}`}>
                  نکته کلیدی: هر ۴۵ دقیقه به مدت ۲۰ ثانیه به فاصله دور نگاه کنید تا چشم استراحت کند.
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Section 2: ابزارها و نشانه‌گذاری */}
      {showSection('tools') && (
        <section className="space-y-3">
          <div className="px-1 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200/70 dark:border-sky-800/40 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0 shadow-2xs">
                <SolidPenIcon className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-neutral-950 dark:text-neutral-50 tracking-tight">
                  ابزارها و نشانه‌گذاری
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
                  جایگاه کپسول شناور، رفتار قلم، هایلایتر و خط‌کش
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-3xl shadow-[0_12px_32px_-8px_rgba(0,0,0,0.06),0_2px_8px_-2px_rgba(0,0,0,0.03)] dark:shadow-[0_12px_32px_-8px_rgba(0,0,0,0.45)] overflow-hidden divide-y divide-neutral-100 dark:divide-neutral-800/90">
            {/* Capsule Position Selector */}
            <div className="p-4 sm:p-5 space-y-3.5">
              <div>
                <span className="text-xs sm:text-[13px] font-bold text-neutral-900 dark:text-neutral-100 block">
                  موقعیت کپسول ابزار روی صفحه
                </span>
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mt-0.5">
                  محل قرارگیری نوار شناور ابزارها هنگام مطالعه جزوه
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  {
                    id: 'bottom-center' as const,
                    label: 'پایین صفحه',
                    desc: 'افقی · وسط',
                    pillClass: 'bottom-1.5 left-1/2 -translate-x-1/2 w-8 h-1.5 rounded-full',
                  },
                  {
                    id: 'top-center' as const,
                    label: 'بالای صفحه',
                    desc: 'افقی · وسط',
                    pillClass: 'top-1.5 left-1/2 -translate-x-1/2 w-8 h-1.5 rounded-full',
                  },
                  {
                    id: 'right-center' as const,
                    label: 'لبه راست',
                    desc: 'عمودی · وسط',
                    pillClass: 'top-1/2 -translate-y-1/2 right-1.5 w-1.5 h-6 rounded-full',
                  },
                  {
                    id: 'left-center' as const,
                    label: 'لبه چپ',
                    desc: 'عمودی · وسط',
                    pillClass: 'top-1/2 -translate-y-1/2 left-1.5 w-1.5 h-6 rounded-full',
                  },
                ].map((item) => {
                  const isSelected = capsulePos === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectCapsulePos(item.id)}
                      className={`p-3 rounded-2xl text-right cursor-pointer flex flex-col justify-between transition-all ios-spring-card ${
                        isSelected
                          ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 shadow-sm'
                          : 'bg-neutral-50/90 dark:bg-neutral-800/50 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200 border border-neutral-200/70 dark:border-neutral-800'
                      }`}
                    >
                      <div
                        className={`w-full h-12 rounded-xl mb-2.5 relative overflow-hidden transition-colors ${
                          isSelected
                            ? 'bg-neutral-800 dark:bg-neutral-200/90'
                            : 'bg-white dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-700/60'
                        }`}
                      >
                        <div
                          className={`w-3/5 h-1 rounded-full mx-auto mt-3 ${
                            isSelected ? 'bg-neutral-700 dark:bg-neutral-300' : 'bg-neutral-100 dark:bg-neutral-800'
                          }`}
                        />
                        <div
                          className={`w-2/5 h-1 rounded-full mx-auto mt-1.5 ${
                            isSelected ? 'bg-neutral-700 dark:bg-neutral-300' : 'bg-neutral-100 dark:bg-neutral-800'
                          }`}
                        />
                        <div
                          className={`absolute ${item.pillClass} ${
                            isSelected
                              ? 'bg-white dark:bg-neutral-900 shadow-xs'
                              : 'bg-neutral-900 dark:bg-neutral-200'
                          }`}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-1 w-full">
                        <div className="min-w-0">
                          <span className="text-[11px] font-extrabold block truncate">{item.label}</span>
                          <span
                            className={`text-[10px] block truncate ${
                              isSelected
                                ? 'text-neutral-300 dark:text-neutral-600'
                                : 'text-neutral-400 dark:text-neutral-500'
                            }`}
                          >
                            {item.desc}
                          </span>
                        </div>
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 text-white dark:text-neutral-950 shrink-0" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-neutral-50/40 dark:hover:bg-neutral-800/25 transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 flex items-center justify-center shrink-0">
                  <Highlighter className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs sm:text-[13px] font-bold text-neutral-900 dark:text-neutral-100 block">
                    صاف کردن خودکار خطوط هایلایتر
                  </span>
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mt-0.5">
                    تراز هوشمند خطوط هایلایت روی سطرهای متن
                  </span>
                </div>
              </div>
              <AppleToggle
                checked={autoStraighten}
                onChange={handleToggleAutoStraighten}
              />
            </div>

            <div className="p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-neutral-50/40 dark:hover:bg-neutral-800/25 transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 flex items-center justify-center shrink-0">
                  <Ruler className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs sm:text-[13px] font-bold text-neutral-900 dark:text-neutral-100 block">
                    قفل زاویه خط‌کش روی ۹۰ درجه
                  </span>
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mt-0.5">
                    ثبت خطوط دقیق افقی و عمودی هنگام استفاده از خط‌کش
                  </span>
                </div>
              </div>
              <AppleToggle
                checked={rulerLock90}
                onChange={handleToggleRulerLock90}
              />
            </div>

            <div className="p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-neutral-50/40 dark:hover:bg-neutral-800/25 transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs sm:text-[13px] font-bold text-neutral-900 dark:text-neutral-100 block">
                    ذخیره خودکار تغییرات هنگام خروج
                  </span>
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mt-0.5">
                    ثبت خودکار یادداشت‌ها و خطوط بدون نیاز به تایید دستی
                  </span>
                </div>
              </div>
              <AppleToggle
                checked={autoSaveOnExit}
                onChange={handleToggleAutoSave}
              />
            </div>

            <div className="px-4 sm:px-5 py-3 bg-neutral-50/70 dark:bg-neutral-950/35 flex items-center gap-2.5 text-[11px] text-neutral-500 dark:text-neutral-400">
              <Sparkles className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>
                برای تغییر رنگ یا ضخامت هر ابزار، روی آیکون آن در نوار ابزار{' '}
                <strong className="text-neutral-900 dark:text-neutral-100 font-bold">دوبار کلیک</strong> کنید.
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Section 3: پومودورو و تمرکز */}
      {showSection('pomodoro') && (
        <section className="space-y-3">
          <div className="px-1 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200/70 dark:border-rose-800/40 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 shadow-2xs">
                <SolidTimerIcon className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-neutral-950 dark:text-neutral-50 tracking-tight">
                  پومودورو و تمرکز
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
                  زمان‌بندی چرخه‌های مطالعه، استراحت، صدای اعلان و هشدار
                </p>
              </div>
            </div>
            <span className="hidden sm:inline text-[11px] font-semibold text-neutral-400 dark:text-neutral-500 tabular-nums shrink-0">
              {localPomodoro.focusDuration} / {localPomodoro.shortBreakDuration} / {localPomodoro.longBreakDuration} دقیقه
            </span>
          </div>

          <div className="bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-3xl shadow-[0_12px_32px_-8px_rgba(0,0,0,0.06),0_2px_8px_-2px_rgba(0,0,0,0.03)] dark:shadow-[0_12px_32px_-8px_rgba(0,0,0,0.45)] overflow-hidden divide-y divide-neutral-100 dark:divide-neutral-800/90">
            {/* Focus duration */}
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span className="text-xs sm:text-[13px] font-bold text-neutral-900 dark:text-neutral-100 block">
                  مدت زمان تمرکز (دقیقه)
                </span>
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mt-0.5">
                  مدت زمان هر دور مطالعه بدون حواس‌پرتی
                </span>
              </div>
              <div className="inline-flex items-center gap-1 bg-neutral-100/90 dark:bg-neutral-800/90 border border-neutral-200/60 dark:border-neutral-700/60 p-1 rounded-2xl flex-wrap shrink-0">
                {[15, 20, 25, 30, 45, 50].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() =>
                      handleSavePomodoro({
                        ...localPomodoro,
                        focusDuration: mins,
                      })
                    }
                    className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer tabular-nums whitespace-nowrap ${
                      localPomodoro.focusDuration === mins
                        ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 shadow-xs'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                  >
                    {mins}
                  </button>
                ))}
              </div>
            </div>

            {/* Short break duration */}
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span className="text-xs sm:text-[13px] font-bold text-neutral-900 dark:text-neutral-100 block">
                  استراحت کوتاه (دقیقه)
                </span>
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mt-0.5">
                  فاصله میان هر دور مطالعه
                </span>
              </div>
              <div className="inline-flex items-center gap-1 bg-neutral-100/90 dark:bg-neutral-800/90 border border-neutral-200/60 dark:border-neutral-700/60 p-1 rounded-2xl flex-wrap shrink-0">
                {[3, 5, 8, 10].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() =>
                      handleSavePomodoro({
                        ...localPomodoro,
                        shortBreakDuration: mins,
                      })
                    }
                    className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer tabular-nums whitespace-nowrap ${
                      localPomodoro.shortBreakDuration === mins
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                  >
                    {mins}
                  </button>
                ))}
              </div>
            </div>

            {/* Long break duration */}
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span className="text-xs sm:text-[13px] font-bold text-neutral-900 dark:text-neutral-100 block">
                  استراحت طولانی (دقیقه)
                </span>
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mt-0.5">
                  استراحت عمیق پس از تکمیل چند دور متوالی
                </span>
              </div>
              <div className="inline-flex items-center gap-1 bg-neutral-100/90 dark:bg-neutral-800/90 border border-neutral-200/60 dark:border-neutral-700/60 p-1 rounded-2xl flex-wrap shrink-0">
                {[15, 20, 30].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() =>
                      handleSavePomodoro({
                        ...localPomodoro,
                        longBreakDuration: mins,
                      })
                    }
                    className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer tabular-nums whitespace-nowrap ${
                      localPomodoro.longBreakDuration === mins
                        ? 'bg-sky-600 text-white shadow-xs'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                  >
                    {mins}
                  </button>
                ))}
              </div>
            </div>

            {/* Sound Type */}
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-9 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 flex items-center justify-center shrink-0">
                  <Volume2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs sm:text-[13px] font-bold text-neutral-900 dark:text-neutral-100 block">
                    صدای زنگ پایان زمان
                  </span>
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mt-0.5">
                    انتخاب تن اعلان و پخش تست فوری
                  </span>
                </div>
              </div>
              <div className="inline-flex items-center gap-1 bg-neutral-100/90 dark:bg-neutral-800/90 border border-neutral-200/60 dark:border-neutral-700/60 p-1 rounded-2xl flex-wrap shrink-0">
                {(
                  [
                    { id: 'crystal', label: 'کریستال' },
                    { id: 'zen', label: 'ذن' },
                    { id: 'marimba', label: 'ماریمبا' },
                    { id: 'bell', label: 'زنگوله' },
                  ] as { id: PomodoroSound; label: string }[]
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      handleSavePomodoro({
                        ...localPomodoro,
                        soundType: s.id,
                      });
                      playMinimalPomodoroSound(s.id, localPomodoro.soundVolume);
                    }}
                    className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                      localPomodoro.soundType === s.id
                        ? 'bg-white dark:bg-neutral-700 text-neutral-950 dark:text-white shadow-xs'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Auto-start breaks */}
            <div className="p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-neutral-50/40 dark:hover:bg-neutral-800/25 transition-colors">
              <div className="min-w-0 flex-1">
                <span className="text-xs sm:text-[13px] font-bold text-neutral-900 dark:text-neutral-100 block">
                  شروع خودکار زمان استراحت
                </span>
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mt-0.5">
                  پس از پایان زمان تمرکز، تایمر استراحت بلافاصله فعال شود
                </span>
              </div>
              <AppleToggle
                checked={localPomodoro.autoStartBreaks}
                onChange={(val) =>
                  handleSavePomodoro({
                    ...localPomodoro,
                    autoStartBreaks: val,
                  })
                }
              />
            </div>

            {/* Browser Notifications */}
            <div className="p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-neutral-50/40 dark:hover:bg-neutral-800/25 transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs sm:text-[13px] font-bold text-neutral-900 dark:text-neutral-100 block">
                    اعلان‌های سیستم
                  </span>
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mt-0.5">
                    نمایش اعلان هنگام پایان تایمر در پس‌زمینه
                  </span>
                </div>
              </div>
              <AppleToggle
                checked={localPomodoro.browserNotifications}
                onChange={(val) => {
                  if (val && 'Notification' in window) {
                    Notification.requestPermission();
                  }
                  handleSavePomodoro({
                    ...localPomodoro,
                    browserNotifications: val,
                  });
                }}
              />
            </div>
          </div>
        </section>
      )}

      {/* Section 4: کلیدهای میانبر */}
      {showSection('shortcuts') && (
        <section className="space-y-3">
          <div className="px-1 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-violet-50 dark:bg-violet-950/60 border border-violet-200/70 dark:border-violet-800/40 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0 shadow-2xs">
                <SolidKeyboardIcon className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-neutral-950 dark:text-neutral-50 tracking-tight">
                  کلیدهای میانبر
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
                  روی کلید هر ابزار کلیک کنید و کلید جدید را روی کیبورد بزنید
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleResetShortcutsInternal}
              className="h-9 px-3.5 text-xs text-neutral-700 dark:text-neutral-200 hover:text-neutral-950 dark:hover:text-white bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 border border-neutral-200/80 dark:border-neutral-700 rounded-xl font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer shrink-0 shadow-2xs whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>بازنشانی کلیدها</span>
            </button>
          </div>

          {duplicateInfo.hasDuplicates && (
            <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/70 text-red-700 dark:text-red-300 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <span className="font-bold block">تداخل کلیدهای میانبر شناسایی شد!</span>
                <p className="text-[11px] text-red-600 dark:text-red-300 leading-relaxed">
                  کلیدهای قرمز شده برای بیش از یک ابزار انتخاب شده‌اند (
                  {duplicateInfo.duplicates
                    .map((d) => `«${formatShortcutLabel(d.key)}»`)
                    .join('، ')}
                  ). برای عملکرد صحیح، برای هر ابزار کلید مجزا تعیین کنید.
                </p>
              </div>
            </div>
          )}

          <div className="bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-3xl shadow-[0_12px_32px_-8px_rgba(0,0,0,0.06),0_2px_8px_-2px_rgba(0,0,0,0.03)] dark:shadow-[0_12px_32px_-8px_rgba(0,0,0,0.45)] overflow-hidden p-3.5 sm:p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                { id: 'hand' as const, label: 'ابزار دست (جابجایی)', icon: FlatHandIcon },
                { id: 'select' as const, label: 'ابزار انتخاب و جابه‌جایی', icon: MousePointer },
                { id: 'pen' as const, label: 'قلم یادداشت‌برداری', icon: PenTool },
                { id: 'highlighter' as const, label: 'هایلایتر متن', icon: Highlighter },
                { id: 'ruler' as const, label: 'خط‌کش و آندرلاین', icon: Ruler },
                { id: 'eraser' as const, label: 'پاک‌کن خطوط', icon: Eraser },
                { id: 'stickyNote' as const, label: 'یادداشت چسبان', icon: StickyNote },
                { id: 'quickNotes' as const, label: 'دفترچه یادداشت سریع', icon: Edit3 },
              ].map((item) => {
                const Icon = item.icon;
                const currentKey = activeShortcuts[item.id] || '';
                const isEditing = editingShortcut === item.id;
                const conflicts = duplicateInfo.byTool[item.id] || [];
                const isDuplicate = conflicts.length > 0;

                return (
                  <div
                    key={item.id}
                    className={`p-3 rounded-2xl border flex items-center justify-between gap-2.5 transition-colors ${
                      isDuplicate && !isEditing
                        ? 'bg-red-50/75 dark:bg-red-950/35 border-red-200 dark:border-red-900/60'
                        : isEditing
                        ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700'
                        : 'bg-neutral-50/70 dark:bg-neutral-800/45 border-neutral-200/70 dark:border-neutral-800 hover:bg-neutral-100/70 dark:hover:bg-neutral-800/70'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8.5 h-8.5 rounded-xl flex items-center justify-center shrink-0 ${
                          isDuplicate && !isEditing
                            ? 'bg-red-100 dark:bg-red-900/50 text-red-600 dark:text-red-400'
                            : 'bg-white dark:bg-neutral-800 border border-neutral-200/70 dark:border-neutral-700/70 text-neutral-700 dark:text-neutral-300 shadow-2xs'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100 block truncate">
                          {item.label}
                        </span>
                        {isDuplicate && !isEditing && (
                          <span className="text-[10px] font-medium text-red-600 dark:text-red-400 block truncate mt-0.5">
                            تکراری با: {conflicts.map((t) => TOOL_SHORTCUT_LABELS[t]).join('، ')}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      dir="ltr"
                      onClick={() => setEditingShortcut(isEditing ? null : item.id)}
                      className={`min-w-12 h-8.5 px-3 rounded-xl font-mono font-extrabold text-[11px] tracking-wide transition-all cursor-pointer flex items-center justify-center shrink-0 whitespace-nowrap ${
                        isEditing
                          ? 'bg-amber-500 text-white shadow-sm ring-2 ring-amber-300 dark:ring-amber-500/40'
                          : isDuplicate
                          ? 'bg-red-100 dark:bg-red-950/80 text-red-700 dark:text-red-300 border border-red-400 dark:border-red-700'
                          : 'bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-700 text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-neutral-700 border-b-[3px] active:border-b active:translate-y-0.5 shadow-2xs'
                      }`}
                    >
                      {isEditing ? 'کلید؟' : formatShortcutLabel(currentKey)}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Section 5: حافظه و داده‌ها */}
      {showSection('storage') && (
        <section className="space-y-3">
          <div className="px-1 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 shadow-2xs">
                <SolidStorageIcon className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-neutral-950 dark:text-neutral-50 tracking-tight">
                  حافظه و پشتیبان‌گیری
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
                  گزارش داده‌ها، تهیه فایل پشتیبان کامل و بازیابی اطلاعات
                </p>
              </div>
            </div>
          </div>

          {/* Success notification banners */}
          {exportSuccessInfo && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/70 text-emerald-800 dark:text-emerald-200 text-xs flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  پشتیبان کامل دانلود شد ({exportSuccessInfo.filesCount} فایل،{' '}
                  {exportSuccessInfo.stickyNotesCount} استیکی‌نوت ·{' '}
                  {formatBytes(exportSuccessInfo.sizeBytes)}).
                </span>
              </div>
              <button
                type="button"
                onClick={() => setExportSuccessInfo(null)}
                className="p-1 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded-lg text-emerald-700 dark:text-emerald-300 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {restoreSuccessStats && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/70 text-emerald-800 dark:text-emerald-200 text-xs flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  اطلاعات بازیابی شد ({restoreSuccessStats.filesRestored} فایل،{' '}
                  {restoreSuccessStats.stickyNotesRestored} استیکی‌نوت،{' '}
                  {restoreSuccessStats.notesRestored} یادداشت).
                </span>
              </div>
              <button
                type="button"
                onClick={() => setRestoreSuccessStats(null)}
                className="p-1 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded-lg text-emerald-700 dark:text-emerald-300 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-3xl shadow-[0_12px_32px_-8px_rgba(0,0,0,0.06),0_2px_8px_-2px_rgba(0,0,0,0.03)] dark:shadow-[0_12px_32px_-8px_rgba(0,0,0,0.45)] overflow-hidden divide-y divide-neutral-100 dark:divide-neutral-800/90">
            {/* Clean Divided Workspace Data Metrics Grid (No Nested Cards) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-neutral-100 dark:divide-neutral-800/90 bg-neutral-50/45 dark:bg-neutral-950/25">
              {[
                { label: 'فایل‌های درسی', value: studyFilesCount },
                { label: 'استیکی‌نوت‌ها', value: totalStickyNotesCount },
                { label: 'یادداشت‌ها', value: notesCount },
                { label: 'نشست‌های پومودورو', value: sessionsCount },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="px-4 py-3.5 flex flex-col justify-between"
                >
                  <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                    {stat.label}
                  </span>
                  <span className="text-xl font-black text-neutral-950 dark:text-white font-mono tabular-nums mt-1 tracking-tight">
                    {stat.value}
                  </span>
                </div>
              ))}
            </div>

            {/* 1. دانلود همه چی کامل */}
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 hover:bg-neutral-50/50 dark:hover:bg-neutral-800/35 transition-colors">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 flex items-center justify-center shrink-0">
                  <Download className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <span className="text-xs sm:text-[13px] font-bold text-neutral-900 dark:text-neutral-100 block leading-snug">
                    پشتیبان‌گیری کامل (JSON)
                  </span>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
                    خروجی کامل شامل فایل‌های PDF، یادداشت‌ها، استیکی‌نوت‌ها و تنظیمات
                  </p>
                  {isExportingFullBackup && (
                    <div className="pt-1.5 space-y-1 max-w-md">
                      <div className="flex items-center justify-between text-[10px] text-neutral-600 dark:text-neutral-300 font-medium">
                        <span>{exportProgressText || 'در حال آماده‌سازی فایل‌ها...'}</span>
                      </div>
                      <div className="w-full bg-neutral-100 dark:bg-neutral-800 rounded-full h-1.5 overflow-hidden">
                        <div className="bg-neutral-900 dark:bg-white h-1.5 rounded-full animate-pulse w-full" />
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={handleDownloadFullBackup}
                disabled={isExportingFullBackup}
                className="w-full sm:w-44 h-10 px-4 bg-neutral-900 dark:bg-white hover:bg-neutral-800 dark:hover:bg-neutral-200 text-white dark:text-neutral-950 text-xs font-bold rounded-xl cursor-pointer shadow-xs flex items-center justify-center gap-1.5 shrink-0 transition-all ios-spring-btn disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
              >
                {isExportingFullBackup ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>در حال دریافت...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    <span>دانلود نسخه کامل</span>
                  </>
                )}
              </button>
            </div>

            {/* 2. بازیابی */}
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 hover:bg-neutral-50/50 dark:hover:bg-neutral-800/35 transition-colors">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Upload className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <span className="text-xs sm:text-[13px] font-bold text-neutral-900 dark:text-neutral-100 block leading-snug">
                    بازیابی از فایل پشتیبان
                  </span>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 leading-relaxed">
                    انتخاب یک یا چند فایل JSON برای بازگردانی و ادغام خودکار داده‌ها
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full sm:w-44 h-10 px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl cursor-pointer shadow-xs flex items-center justify-center gap-1.5 shrink-0 transition-all ios-spring-btn whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>انتخاب فایل JSON</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Section 6: حالت بهینه */}
      {showSection('performance') && (
        <section className="space-y-3">
          <div className="px-1 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-neutral-200/75 dark:bg-neutral-800 border border-neutral-300/60 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 flex items-center justify-center shrink-0 shadow-2xs">
                <SolidBoltIcon className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-extrabold text-neutral-950 dark:text-neutral-50 tracking-tight">
                  عملکرد و حالت بهینه
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
                  کاهش بار گرافیکی برای پاسخ‌گویی سریع‌تر در سیستم‌های ضعیف
                </p>
              </div>
            </div>
            <span
              className={`hidden sm:inline text-[11px] font-bold shrink-0 ${
                isLightweightMode
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-neutral-400 dark:text-neutral-500'
              }`}
            >
              {isLightweightMode ? 'حالت بهینه فعال' : 'حالت استاندارد'}
            </span>
          </div>

          <div className="bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-3xl shadow-[0_12px_32px_-8px_rgba(0,0,0,0.06),0_2px_8px_-2px_rgba(0,0,0,0.03)] dark:shadow-[0_12px_32px_-8px_rgba(0,0,0,0.45)] overflow-hidden">
            <div className="p-4 sm:p-5 flex items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <span className="text-xs sm:text-[13px] font-bold text-neutral-900 dark:text-neutral-100 block">
                  فعال‌سازی حالت بهینه (Eco Mode)
                </span>
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mt-1 leading-relaxed">
                  غیرفعال‌سازی افکت‌های محوشدگی (Blur)، سایه‌های سنگین، انیمیشن‌ها و بهینه‌سازی رندر صفحات PDF
                </span>
              </div>
              <AppleToggle
                checked={isLightweightMode}
                onChange={handleToggleLightweightMode}
              />
            </div>
          </div>
        </section>
      )}

      {/* Restore Confirmation Modal */}
      {inspectModalOpen && inspectionResult && (
        <div
          className="fixed inset-0 z-[100] bg-black/50 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          onClick={() => {
            if (!isRestoring) setInspectModalOpen(false);
          }}
        >
          <div
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-neutral-900 dark:border dark:border-neutral-800 rounded-3xl shadow-[0_24px_60px_-8px_rgba(0,0,0,0.28)] dark:shadow-[0_24px_60px_-8px_rgba(0,0,0,0.65)] overflow-hidden animate-ios-modal flex flex-col"
          >
            <div className="p-4 sm:p-5 flex items-center justify-between bg-white dark:bg-neutral-900 border-b border-neutral-100 dark:border-neutral-800">
              <div className="flex items-center gap-2.5">
                <FileCheck className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400" />
                <h4 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                  تایید بازیابی اطلاعات
                </h4>
              </div>
              <button
                type="button"
                disabled={isRestoring}
                onClick={() => setInspectModalOpen(false)}
                className="p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5 text-xs">
              {inspectionResult.isValid ? (
                <>
                  <div className="p-3.5 bg-neutral-100/80 dark:bg-neutral-800/80 rounded-2xl space-y-1.5 text-neutral-600 dark:text-neutral-400 tabular-nums">
                    {selectedBackupFiles.length > 1 && (
                      <div className="flex justify-between">
                        <span>فایل‌های پشتیبان انتخاب‌شده:</span>
                        <strong className="text-emerald-700 dark:text-emerald-400">
                          {selectedBackupFiles.length} فایل JSON
                        </strong>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>فایل‌های درسی:</span>
                      <strong className="text-neutral-900 dark:text-neutral-100">
                        {inspectionResult.stats.filesCount} فایل
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span>استیکی‌نوت‌ها:</span>
                      <strong className="text-amber-700 dark:text-amber-400">
                        {inspectionResult.stats.stickyNotesCount} عدد
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span>یادداشت‌های متنی:</span>
                      <strong className="text-neutral-900 dark:text-neutral-100">
                        {inspectionResult.stats.notesCount} مورد
                      </strong>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="font-bold text-neutral-700 dark:text-neutral-300 block">
                      شیوه بازیابی:
                    </span>
                    <div className="space-y-2">
                      <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-neutral-100/75 dark:bg-neutral-800/70 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer transition-colors">
                        <input
                          type="radio"
                          name="restoreMode"
                          checked={restoreMode === 'merge'}
                          onChange={() => setRestoreMode('merge')}
                          className="text-emerald-600"
                        />
                        <div>
                          <span className="font-bold text-neutral-900 dark:text-neutral-100 block">
                            ترکیب و ادغام با فایل‌های فعلی (پیشنهادی)
                          </span>
                          <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block">
                            فایل‌ها و یادداشت‌های فعلی حفظ شده و با بکاپ جدید ترکیب می‌شوند
                          </span>
                        </div>
                      </label>
                      <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-neutral-100/75 dark:bg-neutral-800/70 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer transition-colors">
                        <input
                          type="radio"
                          name="restoreMode"
                          checked={restoreMode === 'replace'}
                          onChange={() => setRestoreMode('replace')}
                          className="text-emerald-600"
                        />
                        <div>
                          <span className="font-bold text-neutral-900 dark:text-neutral-100 block">
                            جایگزینی کامل
                          </span>
                          <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block">
                            داده‌های فعلی پاک شده و فقط اطلاعات این بکاپ جایگزین می‌شود
                          </span>
                        </div>
                      </label>
                    </div>
                  </div>

                  {isRestoring && (
                    <div className="p-3 rounded-xl bg-neutral-900 dark:bg-neutral-800 text-white flex items-center gap-2 text-xs">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                      <span>{restoreProgressText || 'در حال بازیابی فایل‌ها...'}</span>
                    </div>
                  )}
                </>
              ) : (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 space-y-1">
                  <span className="font-bold block">فایل پشتیبان نامعتبر است:</span>
                  <p>{inspectionResult.errorMessage || 'قالب این فایل معتبر نیست.'}</p>
                </div>
              )}
            </div>

            <div className="p-3.5 bg-neutral-100/60 dark:bg-neutral-950/60 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isRestoring}
                onClick={() => setInspectModalOpen(false)}
                className="px-3.5 py-2 bg-white dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 text-xs font-semibold rounded-xl shadow-2xs cursor-pointer transition-colors"
              >
                انصراف
              </button>
              {inspectionResult.isValid && (
                <button
                  type="button"
                  disabled={isRestoring}
                  onClick={handleExecuteRestore}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl cursor-pointer shadow-xs flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isRestoring ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>در حال اجرا...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>تایید و بازیابی</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Factory Reset Confirmation Modal */}
      {showResetConfirm && (
        <div
          className="fixed inset-0 z-[100] bg-black/50 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          dir="rtl"
          onClick={() => setShowResetConfirm(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="factory-reset-title"
            className="bg-white dark:bg-neutral-900 dark:border dark:border-neutral-800 rounded-3xl max-w-sm w-full p-6 shadow-[0_24px_60px_-8px_rgba(0,0,0,0.28)] dark:shadow-[0_24px_60px_-8px_rgba(0,0,0,0.75)] space-y-4 animate-ios-modal text-center my-auto shrink-0"
          >
            <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <RotateCcw className="w-6 h-6" />
            </div>
            <div>
              <h3
                id="factory-reset-title"
                className="text-base font-bold text-neutral-900 dark:text-neutral-100"
              >
                بازنشانی تنظیمات به پیش‌فرض
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 leading-relaxed">
                تمام تنظیمات نمایشگر، پومودورو، ابزارها و کلیدهای میانبر به حالت اولیه بازمی‌گردد. فایل‌ها و یادداشت‌های شما حذف نمی‌شوند.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="flex-1 py-2.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-xl cursor-pointer ios-spring-btn"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={handleFactoryReset}
                className="flex-1 py-2.5 text-xs font-bold text-white bg-neutral-900 dark:bg-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-neutral-200 rounded-xl shadow-md cursor-pointer ios-spring-btn"
              >
                بله، بازنشانی شود
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  // Main Card: Cohesive Studio Window
  const content = (
    <div
      className={`bg-neutral-100/80 dark:bg-neutral-950 flex flex-col select-none overflow-hidden font-sans ${
        isModal
          ? 'w-[96vw] sm:w-[94vw] max-w-5xl h-[86vh] max-h-[780px] rounded-3xl my-auto animate-ios-modal shadow-[0_24px_60px_-8px_rgba(0,0,0,0.28)] dark:shadow-[0_24px_60px_-8px_rgba(0,0,0,0.7)] dark:border dark:border-neutral-800'
          : 'w-full h-full'
      }`}
      dir="rtl"
    >
      {/* Unified Studio Header */}
      <header className="bg-white/95 dark:bg-neutral-900/95 backdrop-blur-md border-b border-neutral-200/70 dark:border-neutral-800/80 shadow-[0_6px_20px_-6px_rgba(0,0,0,0.06)] dark:shadow-[0_6px_20px_-6px_rgba(0,0,0,0.45)] relative z-20 px-4 sm:px-8 py-3.5 shrink-0">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 flex items-center justify-center shadow-sm shrink-0">
              <Sliders className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-neutral-950 dark:text-neutral-50 tracking-tight whitespace-nowrap truncate">
                تنظیمات محیط مطالعه
              </h1>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 whitespace-nowrap truncate">
                {fileName
                  ? `سند فعال: ${fileName}`
                  : 'شخصی‌سازی نمایشگر، ابزارها، تایمر و پشتیبان‌گیری داده‌ها'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              className="h-9.5 px-3 sm:px-3.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200/80 dark:hover:bg-neutral-700 border border-neutral-200/70 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ios-spring-btn whitespace-nowrap shrink-0"
              title="بازنشانی پیش‌فرض"
              aria-label="بازنشانی پیش‌فرض"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">بازنشانی پیش‌فرض</span>
            </button>

            {isModal && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="w-9.5 h-9.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-rose-500 hover:text-white dark:hover:bg-rose-600 text-neutral-600 dark:text-neutral-300 flex items-center justify-center cursor-pointer ios-spring-btn transition-colors shrink-0"
                title="بستن تنظیمات"
                aria-label="بستن تنظیمات"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Category Tabs Bar */}
      <div className="lg:hidden bg-white/90 dark:bg-neutral-900/90 border-b border-neutral-200/60 dark:border-neutral-800 px-4 py-2 overflow-x-auto no-scrollbar shrink-0">
        <div className="flex items-center gap-1.5 w-max">
          {categories.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveCategory(cat.id)}
                className={`h-9 px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-all ${
                  active
                    ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 shadow-2xs'
                    : 'bg-neutral-100/90 dark:bg-neutral-800/80 text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                }`}
              >
                <span className="shrink-0 opacity-85">{cat.icon}</span>
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Two-Column Settings Workspace */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 custom-column-scroll [scrollbar-gutter:stable] min-h-0">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-[272px_minmax(0,1fr)] gap-6 items-start">
          {/* Desktop Sticky Category Rail */}
          <aside
            aria-label="دسته‌بندی تنظیمات"
            style={!isModal ? { animationDelay: '35ms' } : undefined}
            className={`${!isModal ? 'tab-section-rise ' : ''}hidden lg:block sticky top-0 bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-3xl p-2.5 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.06),0_2px_8px_-2px_rgba(0,0,0,0.03)] dark:shadow-[0_12px_32px_-8px_rgba(0,0,0,0.45)] space-y-1`}
          >
            {categories.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`w-full px-3 py-2.5 rounded-2xl flex items-center gap-3 text-right cursor-pointer transition-all group ${
                    active
                      ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 shadow-sm'
                      : 'hover:bg-neutral-100/80 dark:hover:bg-neutral-800/60 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      active ? cat.activeIconClass : cat.accentClass
                    }`}
                  >
                    {cat.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold truncate">
                        {cat.label}
                      </span>
                      {cat.statusText && (
                        <span
                          className={`text-[10px] font-bold shrink-0 ${
                            active
                              ? 'text-rose-300 dark:text-rose-600'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {cat.statusText}
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-[11px] block truncate mt-0.5 ${
                        active
                          ? 'text-neutral-300 dark:text-neutral-600'
                          : 'text-neutral-500 dark:text-neutral-400'
                      }`}
                    >
                      {cat.subtitle}
                    </span>
                  </div>
                  <ChevronLeft
                    className={`w-4 h-4 shrink-0 transition-transform ${
                      active
                        ? 'text-neutral-300 dark:text-neutral-600 -translate-x-0.5'
                        : 'text-neutral-300 dark:text-neutral-600 opacity-0 group-hover:opacity-100'
                    }`}
                  />
                </button>
              );
            })}
          </aside>

          {/* Active Settings Content */}
          <div
            style={!isModal ? { animationDelay: '70ms' } : undefined}
            className={`${!isModal ? 'tab-section-rise ' : ''}min-w-0`}
          >
            {renderAllSettingsSections()}
          </div>
        </div>
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 bg-black/50 dark:bg-black/75 backdrop-blur-2xs flex items-center justify-center p-2 sm:p-3 md:p-4 overflow-y-auto transition-opacity duration-150">
        {content}
      </div>
    );
  }

  return <div className="w-full h-full">{content}</div>;
};

export const SettingsView = React.memo(SettingsViewComponent);
