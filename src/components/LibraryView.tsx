import React, { useState, useMemo, useEffect, useRef, useDeferredValue } from 'react';
import {
  BookOpen,
  FileText,
  Trash2,
  Search,
  Calendar,
  StickyNote,
  Edit3,
  AlertTriangle,
  Plus,
  Download,
  Loader2,
  Folder,
  FolderPlus,
  Star,
  MoreVertical,
  Check,
  X,
  ChevronDown,
  ArrowUpDown,
  Clock,
  LayoutGrid,
  List,
  ArrowDownAZ,
  TrendingUp,
  CheckCircle2,
} from 'lucide-react';
import { StudyFile, FileCategory, NoteItem, StickyNoteItem, extractTimestampFromAny } from '../types';
import { getFileEditsFromStorage, getStudyFileById } from '../utils/fileStorage';
import { normalizePersianSearchText, HighlightedText } from '../utils/searchHighlight';
import { showAppToast } from '../utils/appToast';

interface LibraryViewProps {
  files: StudyFile[];
  onOpenFile: (file: StudyFile) => void;
  onDeleteFile: (id: string, fileName?: string) => void;
  onTriggerNewFile?: () => void;
  onUpdateFile?: (file: StudyFile) => void;
  notes?: NoteItem[];
  onOpenFileAtPage?: (file: StudyFile, pageNumber: number) => void;
  onAddStickyNote?: (
    fileId: string,
    note: {
      pageNumber: number;
      title: string;
      content: string;
      color?: string;
      textColor?: string;
      isBold?: boolean;
    }
  ) => void;
  onUpdateStickyNote?: (fileId: string, updatedNote: StickyNoteItem) => void;
  onDeleteStickyNote?: (fileId: string, stickyNoteId: string) => void;
  onAddNote?: (note: Omit<NoteItem, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onSwitchToNotes?: (noteId?: string) => void;
}

export const CATEGORY_COLOR_CONFIG: Record<
  string,
  { name: string; bg: string; text: string; border: string; dot: string; ring: string }
> = {
  blue: {
    name: 'آبی',
    bg: 'bg-blue-50 dark:bg-blue-950/60',
    text: 'text-blue-700 dark:text-blue-300',
    border: 'border-blue-200 dark:border-blue-800/60',
    dot: 'bg-blue-500',
    ring: 'focus:ring-blue-500',
  },
  emerald: {
    name: 'زمردی',
    bg: 'bg-emerald-50 dark:bg-emerald-950/60',
    text: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-200 dark:border-emerald-800/60',
    dot: 'bg-emerald-500',
    ring: 'focus:ring-emerald-500',
  },
  amber: {
    name: 'کهربایی',
    bg: 'bg-amber-50 dark:bg-amber-950/60',
    text: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-200 dark:border-amber-800/60',
    dot: 'bg-amber-500',
    ring: 'focus:ring-amber-500',
  },
  violet: {
    name: 'بنفش',
    bg: 'bg-purple-50 dark:bg-purple-950/60',
    text: 'text-purple-700 dark:text-purple-300',
    border: 'border-purple-200 dark:border-purple-800/60',
    dot: 'bg-purple-500',
    ring: 'focus:ring-purple-500',
  },
  rose: {
    name: 'رز',
    bg: 'bg-rose-50 dark:bg-rose-950/60',
    text: 'text-rose-700 dark:text-rose-300',
    border: 'border-rose-200 dark:border-rose-800/60',
    dot: 'bg-rose-500',
    ring: 'focus:ring-rose-500',
  },
  cyan: {
    name: 'فیروزه‌ای',
    bg: 'bg-cyan-50 dark:bg-cyan-950/60',
    text: 'text-cyan-700 dark:text-cyan-300',
    border: 'border-cyan-200 dark:border-cyan-800/60',
    dot: 'bg-cyan-500',
    ring: 'focus:ring-cyan-500',
  },
  orange: {
    name: 'نارنجی',
    bg: 'bg-orange-50 dark:bg-orange-950/60',
    text: 'text-orange-700 dark:text-orange-300',
    border: 'border-orange-200 dark:border-orange-800/60',
    dot: 'bg-orange-500',
    ring: 'focus:ring-orange-500',
  },
  neutral: {
    name: 'دودی',
    bg: 'bg-neutral-100 dark:bg-neutral-800',
    text: 'text-neutral-700 dark:text-neutral-300',
    border: 'border-neutral-200 dark:border-neutral-700',
    dot: 'bg-neutral-500',
    ring: 'focus:ring-neutral-500',
  },
};

// Initial categories (empty by default - user creates custom categories)
const DEFAULT_CATEGORIES: FileCategory[] = [];

const CATEGORIES_STORAGE_KEY = 'study_file_categories';
const SORT_STORAGE_KEY = 'study_file_sort_by';
const VIEW_MODE_STORAGE_KEY = 'study_library_view_mode';

export type SortOption = 'newest' | 'oldest' | 'name' | 'progress';
export type LibraryViewMode = 'grid' | 'list';

export const SORT_OPTIONS: Record<
  SortOption,
  { label: string; shortLabel: string; icon: React.FC<{ className?: string }> }
> = {
  newest: { label: 'جدیدترین فایل‌ها', shortLabel: 'جدیدترین', icon: Clock },
  oldest: { label: 'قدیمی‌ترین فایل‌ها', shortLabel: 'قدیمی‌ترین', icon: Calendar },
  name: { label: 'مرتب‌سازی الفبایی', shortLabel: 'نام فایل', icon: ArrowDownAZ },
  progress: { label: 'بیشترین پیشرفت', shortLabel: 'پیشرفت', icon: TrendingUp },
};

export const LibraryView: React.FC<LibraryViewProps> = React.memo(({
  files,
  onOpenFile,
  onDeleteFile,
  onTriggerNewFile,
  onUpdateFile,
  notes = [],
  onSwitchToNotes,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [fileToDelete, setFileToDelete] = useState<StudyFile | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<LibraryViewMode>(() => {
    try {
      const saved = localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      if (saved === 'list' || saved === 'grid') return saved;
    } catch {}
    return 'grid';
  });

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_MODE_STORAGE_KEY, viewMode);
    } catch {}
  }, [viewMode]);

  const handleFileContextMenu = (file: StudyFile, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveMenuFileId(file.id);
  };

  // Sorting state persisted in localStorage
  const [sortBy, setSortBy] = useState<SortOption>(() => {
    try {
      const saved = localStorage.getItem(SORT_STORAGE_KEY);
      if (saved && saved in SORT_OPTIONS) return saved as SortOption;
    } catch {}
    return 'newest';
  });
  const [isSortDropdownOpen, setIsSortDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(SORT_STORAGE_KEY, sortBy);
    } catch {}
  }, [sortBy]);

  // Categories state loaded from localStorage (cleaned of legacy mock categories)
  const [categories, setCategories] = useState<FileCategory[]>(() => {
    try {
      const saved = localStorage.getItem(CATEGORIES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          // If it contains old mock categories (cat-university, cat-summaries, etc.), wipe them cleanly
          const hasOldMocks = parsed.some(
            (c: any) =>
              c.id === 'cat-university' ||
              c.id === 'cat-summaries' ||
              c.id === 'cat-books' ||
              c.id === 'cat-research' ||
              c.id === 'cat-exams'
          );
          if (hasOldMocks) {
            localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify([]));
            return [];
          }
          return parsed;
        }
      }
    } catch {}
    return DEFAULT_CATEGORIES;
  });

  // Save categories on change
  useEffect(() => {
    try {
      localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(categories));
    } catch {}
  }, [categories]);

  // Category Modal State (Add or Edit)
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<FileCategory | null>(null);
  const [categoryNameInput, setCategoryNameInput] = useState('');
  const [categoryColorInput, setCategoryColorInput] = useState('blue');
  const [categoryToDelete, setCategoryToDelete] = useState<FileCategory | null>(null);

  // File Category Dropdown Popover Anchor
  const [activePickerFileId, setActivePickerFileId] = useState<string | null>(null);
  const pickerDropdownRef = useRef<HTMLDivElement | null>(null);

  // Active context menu for file card (3-dot options)
  const [activeMenuFileId, setActiveMenuFileId] = useState<string | null>(null);
  const menuDropdownRef = useRef<HTMLDivElement | null>(null);

  // Category Submenu Dropdown Popover Anchor (زیرمجموعه کشویی دسته‌بندی‌ها)
  const [isCategorySubmenuOpen, setIsCategorySubmenuOpen] = useState(false);
  const categorySubmenuRef = useRef<HTMLDivElement | null>(null);

  // Close picker and dropdowns on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (pickerDropdownRef.current && !pickerDropdownRef.current.contains(e.target as Node)) {
        setActivePickerFileId(null);
      }
      if (menuDropdownRef.current && !menuDropdownRef.current.contains(e.target as Node)) {
        setActiveMenuFileId(null);
      }
      if (categorySubmenuRef.current && !categorySubmenuRef.current.contains(e.target as Node)) {
        setIsCategorySubmenuOpen(false);
      }
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(e.target as Node)) {
        setIsSortDropdownOpen(false);
      }
    };
    if (activePickerFileId || activeMenuFileId || isCategorySubmenuOpen || isSortDropdownOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
      return () => document.removeEventListener('mousedown', handleOutsideClick);
    }
  }, [activePickerFileId, activeMenuFileId, isCategorySubmenuOpen, isSortDropdownOpen]);

  const cleanFileName = (name?: string): string => {
    if (!name) return 'فایل بدون نام';
    return name.replace(/\.pdf$/i, '').trim() || name;
  };

  // Deduplicate files by name to ensure no duplicates in library
  const uniqueFiles = useMemo(() => {
    const seen = new Set<string>();
    return files.filter((f) => {
      const key = (f.name || '').trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [files]);

  // Counts for each category
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: uniqueFiles.length,
      favorites: uniqueFiles.filter((f) => f.isFavorite).length,
      uncategorized: uniqueFiles.filter((f) => !f.category).length,
    };
    for (const cat of categories) {
      counts[cat.id] = uniqueFiles.filter((f) => f.category === cat.id).length;
    }
    return counts;
  }, [uniqueFiles, categories]);

  const fileSearchMap = useMemo(() => {
    const catById = new Map<string, FileCategory>();
    for (const c of categories) {
      catById.set(c.id, c);
    }
    const map = new Map<string, string>();
    for (const f of uniqueFiles) {
      const catObj = f.category ? catById.get(f.category) : undefined;
      map.set(
        f.id,
        normalizePersianSearchText(`${f.name || ''} ${(f.tags || []).join(' ')} ${catObj?.name || ''}`)
      );
    }
    return map;
  }, [uniqueFiles, categories]);

  // Filtered files according to category and search query
  const filteredFiles = useMemo(() => {
    let list = uniqueFiles;

    // 1. Filter by category
    if (selectedCategory === 'favorites') {
      list = list.filter((f) => f.isFavorite);
    } else if (selectedCategory === 'uncategorized') {
      list = list.filter((f) => !f.category);
    } else if (selectedCategory !== 'all') {
      list = list.filter((f) => f.category === selectedCategory);
    }

    // 2. Filter by search query (Persian-aware, multi-word, cached)
    const normQuery = normalizePersianSearchText(deferredSearchQuery);
    const queryTokens = normQuery ? normQuery.split(' ').filter(Boolean) : [];
    if (queryTokens.length > 0) {
      list = list.filter((f) => {
        const searchable = fileSearchMap.get(f.id) || '';
        for (let i = 0; i < queryTokens.length; i++) {
          if (!searchable.includes(queryTokens[i])) return false;
        }
        return true;
      });
    }

    // Sort: Keep favorites pinned first, then order by selected sortBy
    const getUploadTimestamp = (f: StudyFile): number => {
      return extractTimestampFromAny(f.id, f.lastModified || f.uploadDate);
    };

    return [...list].sort((a, b) => {
      if (a.isFavorite && !b.isFavorite) return -1;
      if (!a.isFavorite && b.isFavorite) return 1;

      if (sortBy === 'name') {
        return cleanFileName(a.name).localeCompare(cleanFileName(b.name), 'fa');
      }

      if (sortBy === 'progress') {
        const pctA =
          a.pageCount && a.pageCount > 0 ? Math.min(1, (a.currentPage || 1) / a.pageCount) : -1;
        const pctB =
          b.pageCount && b.pageCount > 0 ? Math.min(1, (b.currentPage || 1) / b.pageCount) : -1;
        if (pctA !== pctB) return pctB - pctA;
      }

      const tA = getUploadTimestamp(a);
      const tB = getUploadTimestamp(b);

      if (sortBy === 'oldest') {
        if (tA !== tB) return tA - tB;
        const idMatchA = String(a.id).match(/(\d{10,14})/);
        const idMatchB = String(b.id).match(/(\d{10,14})/);
        if (idMatchA && idMatchB && idMatchA[1] !== idMatchB[1]) {
          return Number(idMatchA[1]) - Number(idMatchB[1]);
        }
        return (a.name || '').localeCompare(b.name || '', 'fa');
      }

      if (tA !== tB) return tB - tA;
      const idMatchA = String(a.id).match(/(\d{10,14})/);
      const idMatchB = String(b.id).match(/(\d{10,14})/);
      if (idMatchA && idMatchB && idMatchA[1] !== idMatchB[1]) {
        return Number(idMatchB[1]) - Number(idMatchA[1]);
      }
      return (a.name || '').localeCompare(b.name || '', 'fa');
    });
  }, [uniqueFiles, fileSearchMap, selectedCategory, deferredSearchQuery, sortBy]);

  const librarySummary = useMemo(() => {
    let completed = 0;
    let inProgress = 0;
    for (const f of filteredFiles) {
      if (f.pageCount && f.pageCount > 0) {
        if ((f.currentPage || 1) >= f.pageCount) {
          completed += 1;
        } else if ((f.currentPage || 1) > 1) {
          inProgress += 1;
        }
      }
    }
    return {
      total: filteredFiles.length,
      completed,
      inProgress,
    };
  }, [filteredFiles]);

  const activeSelectedCat = categories.find((c) => c.id === selectedCategory);
  const activeCatCfg = activeSelectedCat
    ? CATEGORY_COLOR_CONFIG[activeSelectedCat.color] || CATEGORY_COLOR_CONFIG.blue
    : null;

  const handleConfirmDelete = () => {
    if (fileToDelete) {
      onDeleteFile(fileToDelete.id, fileToDelete.name);
      setFileToDelete(null);
    }
  };

  const handleExport = async (file: StudyFile, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setExportingId(file.id);
    try {
      let targetFile = file;
      if (!targetFile.data && !targetFile.originalData) {
        const full = await getStudyFileById(file.id);
        if (full) targetFile = full;
      }
      const rawData = targetFile.originalData || targetFile.data;
      if (!rawData || rawData.byteLength === 0) {
        showAppToast('اطلاعات فایل برای ایجاد خروجی دانلود در دسترس نیست.', 'error');
        return;
      }
      const edits = await getFileEditsFromStorage(file.id);
      const exportNotes =
        edits?.stickyNotes && edits.stickyNotes.length > 0
          ? edits.stickyNotes
          : targetFile.stickyNotes || [];
      const hasEditStrokes = Boolean(
        edits?.pageStrokes &&
          Object.values(edits.pageStrokes).some((arr) => Array.isArray(arr) && arr.length > 0)
      );
      const exportStrokes = hasEditStrokes ? edits!.pageStrokes : targetFile.pageStrokes || {};
      const { exportAnnotatedPdf } = await import('../utils/exportPdf');
      await exportAnnotatedPdf({
        pdfData: rawData,
        fileName: file.name,
        pageStrokes: exportStrokes,
        stickyNotes: exportNotes,
        fileId: file.id,
      });
    } catch (err) {
      console.error('Failed to export file from library:', err);
      showAppToast('خطا در دانلود فایل ادیت‌شده.', 'error');
    } finally {
      setExportingId(null);
    }
  };

  // Toggle Favorite
  const handleToggleFavorite = (file: StudyFile, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const updated = { ...file, isFavorite: !file.isFavorite };
    if (onUpdateFile) {
      onUpdateFile(updated);
    }
  };

  // Assign category to file
  const handleAssignCategory = (file: StudyFile, categoryId: string | undefined) => {
    const updated: StudyFile = { ...file, category: categoryId || undefined };
    if (onUpdateFile) {
      onUpdateFile(updated);
    }
    setActivePickerFileId(null);
  };

  // Open modal to create a new category
  const handleOpenAddCategory = () => {
    setEditingCategory(null);
    setCategoryNameInput('');
    setCategoryColorInput('blue');
    setIsCategoryModalOpen(true);
  };

  // Open modal to edit existing category
  const handleOpenEditCategory = (cat: FileCategory, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingCategory(cat);
    setCategoryNameInput(cat.name);
    setCategoryColorInput(cat.color || 'blue');
    setIsCategoryModalOpen(true);
  };

  // Save new or edited category
  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const name = categoryNameInput.trim();
    if (!name) return;

    if (editingCategory) {
      setCategories((prev) =>
        prev.map((c) =>
          c.id === editingCategory.id ? { ...c, name, color: categoryColorInput } : c
        )
      );
    } else {
      const newCat: FileCategory = {
        id: `cat-${Date.now()}`,
        name,
        color: categoryColorInput,
        createdAt: new Date().toISOString(),
      };
      setCategories((prev) => [...prev, newCat]);
    }
    setIsCategoryModalOpen(false);
  };

  // Delete a category
  const handleConfirmDeleteCategory = () => {
    if (!categoryToDelete) return;
    const catId = categoryToDelete.id;

    // Remove category from files (make them uncategorized)
    if (onUpdateFile) {
      uniqueFiles.forEach((file) => {
        if (file.category === catId) {
          onUpdateFile({ ...file, category: undefined });
        }
      });
    }

    setCategories((prev) => prev.filter((c) => c.id !== catId));
    if (selectedCategory === catId) {
      setSelectedCategory('all');
    }
    setCategoryToDelete(null);
  };

  const categoryMap = useMemo(() => {
    const map = new Map<string, FileCategory>();
    for (const c of categories) {
      map.set(c.id, c);
    }
    return map;
  }, [categories]);

  const attachedNotesCountByFile = useMemo(() => {
    const byId = new Map<string, number>();
    const byName = new Map<string, number>();
    for (const n of notes) {
      if (n.attachedFileId) {
        byId.set(n.attachedFileId, (byId.get(n.attachedFileId) || 0) + 1);
      } else if (n.attachedFileName) {
        const key = n.attachedFileName.trim().toLowerCase();
        byName.set(key, (byName.get(key) || 0) + 1);
      }
    }
    return { byId, byName };
  }, [notes]);

  const getCategoryObj = (catId?: string) => {
    if (!catId) return null;
    return categoryMap.get(catId) || null;
  };

  return (
    <div
      className="flex-1 flex flex-col h-full bg-neutral-100/80 dark:bg-neutral-950 overflow-hidden select-none font-sans"
      dir="rtl"
    >
      {/* Unified Top Studio Header + Integrated Command Strip */}
      <div
        className={`bg-white/95 dark:bg-neutral-900/95 backdrop-blur-md border-b border-neutral-200/75 dark:border-neutral-800/80 shadow-[0_6px_20px_-6px_rgba(0,0,0,0.05)] dark:shadow-[0_6px_20px_-6px_rgba(0,0,0,0.45)] shrink-0 relative ${
          isCategorySubmenuOpen || isSortDropdownOpen ? 'z-40' : 'z-20'
        }`}
      >
        <header className="px-4 sm:px-8 py-3.5">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 flex items-center justify-center shadow-sm shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-extrabold text-neutral-950 dark:text-neutral-50 tracking-tight whitespace-nowrap truncate">
                  کتابخانه فایل‌ها
                </h1>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 whitespace-nowrap truncate">
                  مدیریت جزوات، دسته‌بندی‌های موضوعی و پیگیری پیشرفت مطالعه
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleOpenAddCategory}
                className="h-9.5 px-3 sm:px-3.5 bg-neutral-100/90 dark:bg-neutral-800 hover:bg-neutral-200/80 dark:hover:bg-neutral-700 border border-neutral-200/80 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 text-xs font-bold rounded-xl cursor-pointer ios-spring-btn transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 dark:focus-visible:ring-white/25"
                title="ایجاد دسته موضوعی جدید"
                aria-label="دسته جدید"
              >
                <FolderPlus className="w-3.5 h-3.5 shrink-0 text-neutral-600 dark:text-neutral-300" />
                <span className="hidden sm:inline">دسته جدید</span>
              </button>
              {onTriggerNewFile && (
                <button
                  type="button"
                  onClick={onTriggerNewFile}
                  className="h-9.5 px-3.5 bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-950 text-xs font-bold rounded-xl cursor-pointer ios-spring-btn shadow-sm transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/30 dark:focus-visible:ring-white/30"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>فایل جدید</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Integrated Search, Scope Tabs, Categories, Sort & View Command Strip */}
        {uniqueFiles.length > 0 && (
          <div className="border-t border-neutral-100 dark:border-neutral-800/80 bg-neutral-50/55 dark:bg-neutral-950/30 px-4 sm:px-8 py-2.5">
            <div className="max-w-5xl mx-auto flex flex-col lg:flex-row lg:items-center gap-2.5">
              {/* Search Bar */}
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-neutral-400 dark:text-neutral-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="جستجوی عنوان فایل، نام درس یا دسته‌بندی..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-9.5 pr-9 pl-8 bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 focus:border-neutral-400 dark:focus:border-neutral-600 focus:ring-2 focus:ring-neutral-900/10 dark:focus:ring-white/15 rounded-xl text-xs sm:text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-200 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer transition-colors"
                    title="پاک کردن جستجو"
                    aria-label="پاک کردن جستجو"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Filter, Category, Sort & Layout Cluster */}
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                {/* Segmented Scope Tabs: All & Favorites */}
                <div
                  role="group"
                  aria-label="فیلتر سریع فایل‌ها"
                  className="inline-flex items-center gap-1 p-1 bg-neutral-100/90 dark:bg-neutral-800/80 border border-neutral-200/70 dark:border-neutral-700/60 rounded-xl h-9.5 shrink-0"
                >
                  <button
                    type="button"
                    aria-pressed={selectedCategory === 'all'}
                    onClick={() => setSelectedCategory('all')}
                    className={`h-7.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      selectedCategory === 'all'
                        ? 'bg-white dark:bg-neutral-900 text-neutral-950 dark:text-white shadow-xs'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                    }`}
                  >
                    <span>همه</span>
                    <span className="text-[11px] font-mono tabular-nums opacity-65">
                      {categoryCounts.all}
                    </span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={selectedCategory === 'favorites'}
                    onClick={() => setSelectedCategory('favorites')}
                    className={`h-7.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      selectedCategory === 'favorites'
                        ? 'bg-white dark:bg-neutral-900 text-amber-600 dark:text-amber-400 shadow-xs'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                    }`}
                  >
                    <Star
                      className={`w-3.5 h-3.5 shrink-0 ${
                        selectedCategory === 'favorites' ? 'fill-amber-400 text-amber-500' : 'text-amber-500/80'
                      }`}
                    />
                    <span>برگزیده‌ها</span>
                    {categoryCounts.favorites > 0 && (
                      <span className="text-[11px] font-mono tabular-nums opacity-70">
                        {categoryCounts.favorites}
                      </span>
                    )}
                  </button>
                </div>

                {/* Category Submenu Dropdown */}
                <div className={`relative shrink-0 ${isCategorySubmenuOpen ? 'z-50' : ''}`} ref={categorySubmenuRef}>
                  <button
                    type="button"
                    onClick={() => setIsCategorySubmenuOpen(!isCategorySubmenuOpen)}
                    className={`h-9.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 border whitespace-nowrap shrink-0 ${
                      activeSelectedCat && activeCatCfg
                        ? `${activeCatCfg.bg} ${activeCatCfg.text} ${activeCatCfg.border} shadow-2xs`
                        : selectedCategory === 'uncategorized'
                        ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 border-transparent shadow-xs'
                        : isCategorySubmenuOpen
                        ? 'bg-neutral-200/80 dark:bg-neutral-700 border-neutral-300 dark:border-neutral-600 text-neutral-900 dark:text-white'
                        : 'bg-white dark:bg-neutral-900 border-neutral-200/80 dark:border-neutral-800 hover:bg-neutral-100/80 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200'
                    }`}
                  >
                    <Folder className="w-3.5 h-3.5 shrink-0" />
                    {activeSelectedCat && activeCatCfg ? (
                      <span className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${activeCatCfg.dot}`} />
                        <span className="max-w-[110px] truncate">{activeSelectedCat.name}</span>
                      </span>
                    ) : selectedCategory === 'uncategorized' ? (
                      <span>بدون دسته</span>
                    ) : (
                      <span>دسته‌بندی‌ها</span>
                    )}
                    <ChevronDown
                      className={`w-3 h-3 transition-transform duration-200 opacity-60 ${
                        isCategorySubmenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {isCategorySubmenuOpen && (
                    <div
                      className="absolute top-full mt-2 left-1/2 -translate-x-1/2 md:left-0 md:translate-x-0 w-64 sm:w-72 max-w-[calc(100vw-2rem)] z-50"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-2xl shadow-[0_20px_50px_-6px_rgba(0,0,0,0.20),0_4px_12px_-2px_rgba(0,0,0,0.08)] dark:shadow-[0_20px_50px_-6px_rgba(0,0,0,0.7)] p-2.5 animate-ios-jelly origin-top md:origin-top-left select-none">
                        <div className="flex items-center justify-between pb-2 px-2 mb-1 border-b border-neutral-100 dark:border-neutral-800">
                          <span className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                            فیلتر دسته‌بندی
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setIsCategorySubmenuOpen(false);
                              handleOpenAddCategory();
                            }}
                            className="text-[11px] font-bold text-neutral-800 dark:text-neutral-200 hover:text-black dark:hover:text-white flex items-center gap-1 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 px-2 py-0.5 rounded-lg transition-colors cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>دسته جدید</span>
                          </button>
                        </div>

                        <div className="max-h-60 overflow-y-auto space-y-1 py-1">
                          {selectedCategory !== 'all' && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCategory('all');
                                setIsCategorySubmenuOpen(false);
                              }}
                              className="w-full text-right px-2.5 py-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50/80 dark:bg-rose-950/50 hover:bg-rose-100/80 dark:hover:bg-rose-900/50 rounded-xl flex items-center justify-between transition-colors cursor-pointer mb-1"
                            >
                              <div className="flex items-center gap-1.5">
                                <X className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                                <span>نمایش همه فایل‌ها</span>
                              </div>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCategory('all');
                              setIsCategorySubmenuOpen(false);
                            }}
                            className={`w-full text-right px-2.5 py-2 rounded-xl text-xs flex items-center justify-between hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer transition-colors ${
                              selectedCategory === 'all'
                                ? 'font-bold bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white'
                                : 'text-neutral-700 dark:text-neutral-300'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <BookOpen className="w-3.5 h-3.5 text-neutral-400 dark:text-neutral-500" />
                              <span>همه دسته‌بندی‌ها</span>
                            </div>
                            {selectedCategory === 'all' && (
                              <Check className="w-3.5 h-3.5 text-neutral-800 dark:text-neutral-200 shrink-0" />
                            )}
                          </button>

                          {categories.map((cat) => {
                            const cfg = CATEGORY_COLOR_CONFIG[cat.color] || CATEGORY_COLOR_CONFIG.blue;
                            const isCurrent = selectedCategory === cat.id;
                            const count = categoryCounts[cat.id] || 0;

                            return (
                              <div
                                key={cat.id}
                                className={`group flex items-center justify-between rounded-xl px-2.5 py-1.5 transition-colors ${
                                  isCurrent ? 'bg-neutral-100 dark:bg-neutral-800' : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/60'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedCategory(cat.id);
                                    setIsCategorySubmenuOpen(false);
                                  }}
                                  className="flex items-center gap-2 min-w-0 flex-1 text-right text-xs cursor-pointer py-0.5"
                                >
                                  <span className={`w-2 h-2 rounded-full ${cfg.dot} shrink-0`} />
                                  <span
                                    className={`truncate ${
                                      isCurrent ? 'font-bold text-neutral-900 dark:text-white' : 'text-neutral-700 dark:text-neutral-300'
                                    }`}
                                  >
                                    {cat.name}
                                  </span>
                                </button>

                                <div className="flex items-center gap-1 shrink-0">
                                  <span className="text-[11px] font-mono tabular-nums text-neutral-400 dark:text-neutral-500 font-semibold px-1">
                                    {count}
                                  </span>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenEditCategory(cat, e);
                                    }}
                                    className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 p-1 text-neutral-400 dark:text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-100 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-md transition-opacity cursor-pointer"
                                    title="ویرایش دسته"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setCategoryToDelete(cat);
                                    }}
                                    className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 p-1 text-neutral-400 dark:text-neutral-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-md transition-opacity cursor-pointer"
                                    title="حذف دسته"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}

                          {categories.length === 0 && (
                            <div className="py-4 px-3 text-center text-neutral-400 dark:text-neutral-500">
                              <Folder className="w-5 h-5 mx-auto mb-1.5 opacity-40 text-neutral-400 dark:text-neutral-500" />
                              <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                                هیچ دسته‌بندی ایجاد نشده است
                              </p>
                              <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-0.5">
                                می‌توانید با دکمه «دسته جدید» دسته دلخواه بسازید
                              </p>
                            </div>
                          )}

                          {categoryCounts.uncategorized > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCategory('uncategorized');
                                setIsCategorySubmenuOpen(false);
                              }}
                              className={`w-full text-right px-2.5 py-2 rounded-xl text-xs flex items-center justify-between hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer transition-colors ${
                                selectedCategory === 'uncategorized'
                                  ? 'font-bold bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white'
                                  : 'text-neutral-600 dark:text-neutral-400'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-neutral-300 dark:bg-neutral-600" />
                                <span>دسته‌بندی‌نشده</span>
                              </div>
                              <span className="text-[11px] font-mono tabular-nums text-neutral-400 dark:text-neutral-500 font-semibold px-1">
                                {categoryCounts.uncategorized}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Sort Dropdown Button & Popover */}
                <div className="relative shrink-0" ref={sortDropdownRef}>
                  <button
                    type="button"
                    onClick={() => setIsSortDropdownOpen(!isSortDropdownOpen)}
                    className={`h-9.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 border whitespace-nowrap shrink-0 ${
                      sortBy !== 'newest'
                        ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 border-transparent shadow-xs'
                        : 'bg-white dark:bg-neutral-900 hover:bg-neutral-100/80 dark:hover:bg-neutral-800 border-neutral-200/80 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200'
                    }`}
                    title="مرتب‌سازی و ترتیب فایل‌ها"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">
                      {SORT_OPTIONS[sortBy]?.shortLabel || 'جدیدترین'}
                    </span>
                    <ChevronDown
                      className={`w-3 h-3 transition-transform duration-200 opacity-60 ${
                        isSortDropdownOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {isSortDropdownOpen && (
                    <div
                      className="absolute left-0 top-full mt-1.5 w-56 bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-2xl shadow-[0_20px_50px_-6px_rgba(0,0,0,0.20),0_4px_12px_-2px_rgba(0,0,0,0.08)] dark:shadow-[0_20px_50px_-6px_rgba(0,0,0,0.7)] p-2 z-50 animate-ios-jelly origin-top-left select-none"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="px-2.5 py-1.5 text-[11px] font-bold text-neutral-400 dark:text-neutral-500 mb-1 flex items-center justify-between border-b border-neutral-100 dark:border-neutral-800">
                        <span>ترتیب فایل‌ها</span>
                        <ArrowUpDown className="w-3 h-3 text-neutral-400 dark:text-neutral-500" />
                      </div>

                      <div className="space-y-0.5 pt-0.5">
                        {(Object.keys(SORT_OPTIONS) as SortOption[]).map((key) => {
                          const opt = SORT_OPTIONS[key];
                          const Icon = opt.icon;
                          const isCurrent = sortBy === key;

                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => {
                                setSortBy(key);
                                setIsSortDropdownOpen(false);
                              }}
                              className={`w-full text-right px-2.5 py-2 rounded-xl text-xs flex items-center justify-between transition-colors cursor-pointer ${
                                isCurrent
                                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 font-bold shadow-xs'
                                  : 'text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <Icon
                                  className={`w-3.5 h-3.5 ${
                                    isCurrent ? 'text-white dark:text-neutral-950' : 'text-neutral-500 dark:text-neutral-400'
                                  }`}
                                />
                                <span>{opt.label}</span>
                              </div>
                              {isCurrent && <Check className="w-3.5 h-3.5 text-white dark:text-neutral-950 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Grid / List View Mode Switcher */}
                <div
                  role="group"
                  aria-label="حالت نمایش کتابخانه"
                  className="inline-flex items-center gap-0.5 p-1 bg-neutral-100/90 dark:bg-neutral-800/80 border border-neutral-200/70 dark:border-neutral-700/60 rounded-xl h-9.5 shrink-0"
                >
                  <button
                    type="button"
                    aria-pressed={viewMode === 'grid'}
                    onClick={() => setViewMode('grid')}
                    className={`w-7.5 h-7.5 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                      viewMode === 'grid'
                        ? 'bg-white dark:bg-neutral-900 text-neutral-950 dark:text-white shadow-xs'
                        : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                    title="نمایش شبکه‌ای"
                    aria-label="نمایش شبکه‌ای"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewMode === 'list'}
                    onClick={() => setViewMode('list')}
                    className={`w-7.5 h-7.5 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                      viewMode === 'list'
                        ? 'bg-white dark:bg-neutral-900 text-neutral-950 dark:text-white shadow-xs'
                        : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                    title="نمایش لیستی"
                    aria-label="نمایش لیستی"
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <main
        style={{ animationDelay: '35ms' }}
        className="tab-section-rise flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 custom-column-scroll [scrollbar-gutter:stable]"
      >
        <div className="max-w-5xl w-full mx-auto space-y-4 sm:space-y-5">
        {/* Apple-style In-App Delete File Confirmation Dialog */}
        {fileToDelete && (
          <div
            className="fixed inset-0 z-50 bg-black/40 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
            onClick={() => setFileToDelete(null)}
          >
            <div
              className="bg-white dark:bg-neutral-900 dark:border dark:border-neutral-800 rounded-3xl max-w-sm w-full p-6 shadow-[0_24px_60px_-8px_rgba(0,0,0,0.28)] dark:shadow-[0_24px_60px_-8px_rgba(0,0,0,0.75)] space-y-5 animate-ios-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>

              <div className="text-center space-y-2">
                <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-neutral-100">
                  حذف فایل از کتابخانه
                </h3>
                <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed">
                  آیا از حذف فایل{' '}
                  <span className="font-bold text-neutral-800 dark:text-neutral-200">«{fileToDelete.name}»</span> از
                  کتابخانه اطمینان دارید؟
                </p>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setFileToDelete(null)}
                  className="flex-1 py-2.5 px-4 text-xs sm:text-sm font-semibold text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-xl cursor-pointer ios-spring-btn transition-colors"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="flex-1 py-2.5 px-4 text-xs sm:text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl cursor-pointer ios-spring-btn transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>بله، حذف شود</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Category Confirmation Dialog */}
        {categoryToDelete && (
          <div
            className="fixed inset-0 z-50 bg-black/40 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
            onClick={() => setCategoryToDelete(null)}
          >
            <div
              className="bg-white dark:bg-neutral-900 dark:border dark:border-neutral-800 rounded-3xl max-w-sm w-full p-6 shadow-[0_24px_60px_-8px_rgba(0,0,0,0.28)] dark:shadow-[0_24px_60px_-8px_rgba(0,0,0,0.75)] space-y-5 animate-ios-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
                <Folder className="w-6 h-6" />
              </div>

              <div className="text-center space-y-2">
                <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                  حذف دسته‌بندی «{categoryToDelete.name}»
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                  با حذف این دسته، فایل‌های داخل آن حذف نخواهند شد و تنها به حالت «بدون دسته‌بندی» منتقل می‌شوند.
                </p>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCategoryToDelete(null)}
                  className="flex-1 py-2 px-3 text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-xl cursor-pointer ios-spring-btn"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteCategory}
                  className="flex-1 py-2 px-3 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl cursor-pointer shadow-sm ios-spring-btn"
                >
                  حذف دسته‌بندی
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Create / Edit Category Modal */}
        {isCategoryModalOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/40 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200"
            onClick={() => setIsCategoryModalOpen(false)}
          >
            <div
              className="bg-white dark:bg-neutral-900 dark:border dark:border-neutral-800 rounded-3xl max-w-sm w-full p-5 sm:p-6 shadow-[0_24px_60px_-8px_rgba(0,0,0,0.28)] dark:shadow-[0_24px_60px_-8px_rgba(0,0,0,0.75)] space-y-4 animate-ios-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-neutral-900 dark:bg-neutral-800 dark:border dark:border-neutral-700 text-white flex items-center justify-center shadow-xs">
                    <FolderPlus className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                    {editingCategory ? 'ویرایش دسته‌بندی' : 'ایجاد دسته‌بندی جدید'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="w-7 h-7 rounded-full bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-600 dark:text-neutral-300 flex items-center justify-center cursor-pointer ios-spring-tool"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveCategory} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1.5">
                    نام دسته‌بندی:
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="مثلاً: ریاضی مهندسی، زیست‌شناسی، رفرنس‌ها..."
                    value={categoryNameInput}
                    onChange={(e) => setCategoryNameInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-neutral-100/80 dark:bg-neutral-800 rounded-xl text-xs sm:text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-neutral-900/15 dark:focus:ring-white/20 focus:bg-white dark:focus:bg-neutral-800 transition-all"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-2">
                    رنگ برچسب:
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {Object.entries(CATEGORY_COLOR_CONFIG).map(([colorKey, cfg]) => {
                      const isSelected = categoryColorInput === colorKey;
                      return (
                        <button
                          key={colorKey}
                          type="button"
                          onClick={() => setCategoryColorInput(colorKey)}
                          className={`py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ios-spring-tool transition-all ${
                            cfg.bg
                          } ${cfg.text} ${
                            isSelected
                              ? 'ring-2 ring-neutral-900 dark:ring-white shadow-xs'
                              : 'hover:opacity-85'
                          }`}
                        >
                          <span className={`w-2.5 h-2.5 rounded-full ${cfg.dot}`} />
                          <span className="text-[11px] truncate">{cfg.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsCategoryModalOpen(false)}
                    className="flex-1 py-2.5 text-xs font-semibold text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-xl cursor-pointer ios-spring-btn"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 text-xs font-bold text-white dark:text-neutral-950 bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 rounded-xl cursor-pointer shadow-xs ios-spring-btn"
                  >
                    {editingCategory ? 'ذخیره' : 'ایجاد دسته'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}



        {/* Empty State */}
        {uniqueFiles.length === 0 ? (
          <div className="p-10 sm:p-14 bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-3xl text-center flex flex-col items-center justify-center shadow-[0_10px_28px_-6px_rgba(0,0,0,0.06)] dark:shadow-[0_14px_34px_-4px_rgba(0,0,0,0.5)] space-y-3.5">
            <div className="w-14 h-14 rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-700 dark:text-neutral-300">
              <BookOpen className="w-6 h-6" />
            </div>
            <div className="space-y-1.5 max-w-sm">
              <h3 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-neutral-100">
                کتابخانه هنوز خالی است
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                با انتخاب هر فایل PDF، فایل به صورت خودکار با تمام یادداشت‌ها، دسته‌بندی‌ها و صفحه جاری در این
                لیست قرار می‌گیرد.
              </p>
            </div>
            {onTriggerNewFile && (
              <button
                type="button"
                onClick={onTriggerNewFile}
                className="mt-1 px-5 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-950 text-xs font-bold rounded-xl cursor-pointer ios-spring-btn shadow-sm flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>انتخاب اولین فایل</span>
              </button>
            )}
          </div>
        ) : filteredFiles.length === 0 ? (
          <div className="p-10 bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-3xl text-center space-y-3 shadow-[0_8px_24px_-6px_rgba(0,0,0,0.06)] dark:shadow-[0_14px_34px_-4px_rgba(0,0,0,0.5)]">
            <div className="w-11 h-11 rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 flex items-center justify-center mx-auto">
              <Search className="w-5 h-5" />
            </div>
            <div className="text-xs sm:text-sm font-medium text-neutral-600 dark:text-neutral-300">
              فایلی در دسته‌بندی انتخاب‌شده {deferredSearchQuery ? `یا با عنوان «${deferredSearchQuery}»` : ''} پیدا نشد.
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
                setSortBy('newest');
              }}
              className="px-4 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-xs font-bold text-neutral-900 dark:text-neutral-100 cursor-pointer transition-colors"
            >
              نمایش همه فایل‌ها
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Quiet Editorial Summary & Active Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 min-w-0">
                <span className="font-bold text-neutral-800 dark:text-neutral-200 truncate">
                  {selectedCategory === 'all'
                    ? 'همه فایل‌ها'
                    : selectedCategory === 'favorites'
                    ? 'برگزیده‌ها'
                    : selectedCategory === 'uncategorized'
                    ? 'دسته‌بندی‌نشده'
                    : activeSelectedCat?.name || 'فایل‌ها'}
                </span>
                <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-600">·</span>
                <span className="font-mono tabular-nums whitespace-nowrap">
                  {librarySummary.total} فایل
                </span>
                {librarySummary.inProgress > 0 && (
                  <>
                    <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-600 hidden sm:inline">·</span>
                    <span className="font-mono tabular-nums whitespace-nowrap hidden sm:inline">
                      {librarySummary.inProgress} در حال مطالعه
                    </span>
                  </>
                )}
                {librarySummary.completed > 0 && (
                  <>
                    <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-600 hidden sm:inline">·</span>
                    <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400 whitespace-nowrap hidden sm:inline">
                      {librarySummary.completed} تکمیل‌شده
                    </span>
                  </>
                )}
              </div>

              {(selectedCategory !== 'all' || searchQuery || sortBy !== 'newest') && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setSearchQuery('');
                    setSortBy('newest');
                  }}
                  className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <X className="w-3 h-3" />
                  <span>پاکسازی فیلترها</span>
                </button>
              )}
            </div>

            {/* Unified Grid or List Files Container */}
            <div
              className={
                viewMode === 'grid'
                  ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 items-stretch'
                  : 'bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-2xl shadow-[0_4px_16px_-4px_rgba(0,0,0,0.05)] dark:shadow-[0_8px_22px_-4px_rgba(0,0,0,0.45)] divide-y divide-neutral-100 dark:divide-neutral-800/80'
              }
            >
              {filteredFiles.map((file) => {
                const currentPage = file.currentPage && file.currentPage > 0 ? file.currentPage : 1;
                const pageCount = file.pageCount && file.pageCount > 0 ? file.pageCount : 0;
                const percent = pageCount > 0 ? Math.min(100, Math.round((currentPage / pageCount) * 100)) : 0;
                const isCompleted = pageCount > 0 && currentPage >= pageCount;

                const fileCategory = getCategoryObj(file.category);
                const categoryColorCfg = fileCategory
                  ? CATEGORY_COLOR_CONFIG[fileCategory.color] || CATEGORY_COLOR_CONFIG.blue
                  : null;

                const isMenuOpen = activeMenuFileId === file.id;
                const normalizedFileName = (file.name || '').trim().toLowerCase();
                const attachedNotesCount =
                  (attachedNotesCountByFile.byId.get(file.id) || 0) +
                  (normalizedFileName ? attachedNotesCountByFile.byName.get(normalizedFileName) || 0 : 0);
                const stickyNotesCount = file.stickyNotes?.length || 0;
                const totalNotesForFile = stickyNotesCount + attachedNotesCount;

                const renderMenuPopover = () =>
                  isMenuOpen ? (
                    <div
                      ref={menuDropdownRef}
                      onClick={(e) => e.stopPropagation()}
                      className="absolute left-0 top-full mt-1.5 w-60 bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-2xl shadow-[0_20px_50px_-6px_rgba(0,0,0,0.20),0_4px_12px_-2px_rgba(0,0,0,0.08)] dark:shadow-[0_20px_50px_-6px_rgba(0,0,0,0.75)] p-2 z-50 animate-ios-jelly origin-top-left text-xs select-none"
                    >
                      {/* Direct Main Notes Access */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMenuFileId(null);
                          onSwitchToNotes?.();
                        }}
                        className="w-full text-right px-2.5 py-2 rounded-xl flex items-center justify-between text-neutral-800 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer font-semibold mb-1"
                        title="مشاهده در صفحه اصلی یادداشت‌ها"
                      >
                        <span className="flex items-center gap-2">
                          <StickyNote className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span>مشاهده یادداشت‌ها</span>
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-neutral-400 dark:text-neutral-500 font-semibold">
                          {totalNotesForFile}
                        </span>
                      </button>

                      <div className="h-px bg-neutral-100 dark:bg-neutral-800 my-1" />

                      {/* Category Selector Submenu */}
                      <div className="px-2.5 py-1 text-[10px] font-bold text-neutral-400 dark:text-neutral-500 flex items-center justify-between">
                        <span>دسته‌بندی فایل</span>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveMenuFileId(null);
                            handleOpenAddCategory();
                          }}
                          className="text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white flex items-center gap-0.5 text-[10px] cursor-pointer"
                        >
                          <Plus className="w-2.5 h-2.5" />
                          <span>دسته جدید</span>
                        </button>
                      </div>

                      <div className="max-h-36 overflow-y-auto space-y-0.5 mb-1.5 pb-1">
                        <button
                          type="button"
                          onClick={() => {
                            handleAssignCategory(file, undefined);
                            setActiveMenuFileId(null);
                          }}
                          className={`w-full text-right px-2 py-1.5 rounded-xl flex items-center justify-between transition-colors cursor-pointer ${
                            !file.category
                              ? 'bg-neutral-100 dark:bg-neutral-800 font-bold text-neutral-900 dark:text-white'
                              : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/70'
                          }`}
                        >
                          <span className="flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-neutral-300 dark:bg-neutral-600" />
                            <span>بدون دسته‌بندی</span>
                          </span>
                          {!file.category && <Check className="w-3.5 h-3.5 text-neutral-700 dark:text-neutral-200" />}
                        </button>

                        {categories.map((c) => {
                          const cfg = CATEGORY_COLOR_CONFIG[c.color] || CATEGORY_COLOR_CONFIG.blue;
                          const isCurrent = file.category === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                handleAssignCategory(file, c.id);
                                setActiveMenuFileId(null);
                              }}
                              className={`w-full text-right px-2 py-1.5 rounded-xl flex items-center justify-between transition-colors cursor-pointer ${
                                isCurrent
                                  ? 'bg-neutral-100 dark:bg-neutral-800 font-bold text-neutral-900 dark:text-white'
                                  : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/70'
                              }`}
                            >
                              <span className="flex items-center gap-1.5 truncate">
                                <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot} shrink-0`} />
                                <span className="truncate">{c.name}</span>
                              </span>
                              {isCurrent && <Check className="w-3.5 h-3.5 text-neutral-700 dark:text-neutral-200 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>

                      <div className="h-px bg-neutral-100 dark:bg-neutral-800 my-1" />

                      {/* Download */}
                      <button
                        type="button"
                        onClick={(e) => {
                          setActiveMenuFileId(null);
                          handleExport(file, e);
                        }}
                        disabled={exportingId === file.id}
                        className="w-full text-right px-2.5 py-1.5 rounded-xl flex items-center gap-2 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                      >
                        {exportingId === file.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-neutral-600 dark:text-neutral-300" />
                        ) : (
                          <Download className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
                        )}
                        <span>دانلود PDF با یادداشت‌ها</span>
                      </button>

                      {/* Favorite */}
                      <button
                        type="button"
                        onClick={(e) => {
                          setActiveMenuFileId(null);
                          handleToggleFavorite(file, e);
                        }}
                        className="w-full text-right px-2.5 py-1.5 rounded-xl flex items-center gap-2 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            file.isFavorite ? 'fill-amber-400 text-amber-500' : 'text-neutral-500 dark:text-neutral-400'
                          }`}
                        />
                        <span>{file.isFavorite ? 'حذف از برگزیده‌ها' : 'افزودن به برگزیده‌ها'}</span>
                      </button>

                      <div className="h-px bg-neutral-100 dark:bg-neutral-800 my-1" />

                      {/* Delete */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMenuFileId(null);
                          setFileToDelete(file);
                        }}
                        className="w-full text-right px-2.5 py-1.5 rounded-xl flex items-center gap-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                        <span>حذف از کتابخانه</span>
                      </button>
                    </div>
                  ) : null;

                if (viewMode === 'list') {
                  return (
                    <div
                      key={file.id}
                      onClick={() => onOpenFile(file)}
                      onContextMenu={(e) => handleFileContextMenu(file, e)}
                      className={`group relative px-4 py-3 hover:bg-neutral-50/90 dark:hover:bg-neutral-800/45 transition-colors cursor-pointer flex items-center justify-between gap-3 first:rounded-t-2xl last:rounded-b-2xl ${
                        isMenuOpen ? 'z-40 bg-neutral-50 dark:bg-neutral-800/50' : 'z-10'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0 flex-1">
                        <div className="w-9 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 group-hover:bg-neutral-900 dark:group-hover:bg-white group-hover:text-white dark:group-hover:text-neutral-950 flex items-center justify-center shrink-0 transition-colors">
                          <FileText className="w-4 h-4" />
                        </div>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="text-[10px] text-neutral-400 dark:text-neutral-500 truncate">
                            {fileCategory && categoryColorCfg ? (
                              <span className="inline-flex items-center gap-1.5 font-medium">
                                <span className={`w-1.5 h-1.5 rounded-full shrink-0 opacity-75 ${categoryColorCfg.dot}`} />
                                <span>{fileCategory.name}</span>
                              </span>
                            ) : (
                              <span className="text-neutral-400/75 dark:text-neutral-600">بدون دسته‌بندی</span>
                            )}
                          </div>
                          <h3
                            className="text-sm font-extrabold text-neutral-900 dark:text-neutral-100 group-hover:text-black dark:group-hover:text-white truncate"
                            title={file.name}
                          >
                            <HighlightedText text={cleanFileName(file.name)} query={deferredSearchQuery} />
                          </h3>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                        <div className="hidden sm:flex items-center gap-2.5 w-36">
                          <div className="flex-1 h-1.5 bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                isCompleted
                                  ? 'bg-emerald-500'
                                  : percent > 0
                                  ? 'bg-neutral-900 dark:bg-neutral-200'
                                  : 'bg-transparent'
                              }`}
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                          <span
                            className={`text-[11px] font-mono tabular-nums w-10 text-left ${
                              isCompleted
                                ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                                : 'text-neutral-500 dark:text-neutral-400'
                            }`}
                          >
                            {pageCount > 0 ? `${percent}%` : '—'}
                          </span>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => handleToggleFavorite(file, e)}
                            className={`p-1.5 rounded-lg cursor-pointer ios-spring-tool transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40 ${
                              file.isFavorite
                                ? 'text-amber-500'
                                : 'text-neutral-300 dark:text-neutral-600 hover:text-amber-500 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100'
                            }`}
                            title={file.isFavorite ? 'حذف از برگزیده‌ها' : 'افزودن به برگزیده‌ها'}
                            aria-label={file.isFavorite ? 'حذف از برگزیده‌ها' : 'افزودن به برگزیده‌ها'}
                          >
                            <Star className={`w-3.5 h-3.5 ${file.isFavorite ? 'fill-amber-400 text-amber-500' : ''}`} />
                          </button>

                          <div className="relative">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveMenuFileId(isMenuOpen ? null : file.id);
                              }}
                              className={`p-1.5 rounded-lg text-neutral-400 dark:text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer ios-spring-tool transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/25 dark:focus-visible:ring-white/25 ${
                                isMenuOpen ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white' : ''
                              }`}
                              title="عملیات فایل"
                              aria-label="عملیات فایل"
                            >
                              <MoreVertical className="w-3.5 h-3.5" />
                            </button>
                            {renderMenuPopover()}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={file.id}
                    onClick={() => onOpenFile(file)}
                    onContextMenu={(e) => handleFileContextMenu(file, e)}
                    className={`group relative bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 rounded-2xl p-3.5 shadow-[0_4px_14px_-4px_rgba(0,0,0,0.05)] dark:shadow-[0_6px_18px_-4px_rgba(0,0,0,0.4)] hover:shadow-[0_10px_22px_-6px_rgba(0,0,0,0.09)] dark:hover:shadow-[0_12px_24px_-6px_rgba(0,0,0,0.6)] hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between gap-2.5 h-full ios-spring-card ${
                      isMenuOpen ? 'z-40 ring-2 ring-neutral-900/10 dark:ring-white/20' : 'z-10'
                    }`}
                  >
                    {/* Top Row: Faint Small Category + Actions */}
                    <div className="flex items-center justify-between gap-2 w-full">
                      <div className="min-w-0 flex-1">
                        {fileCategory && categoryColorCfg ? (
                          <div className="flex items-center gap-1.5 min-w-0 text-[10px] text-neutral-400 dark:text-neutral-500 font-medium">
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 opacity-75 ${categoryColorCfg.dot}`} />
                            <span className="truncate">{fileCategory.name}</span>
                          </div>
                        ) : (
                          <span className="block text-[10px] text-neutral-400/75 dark:text-neutral-600 truncate">
                            بدون دسته‌بندی
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => handleToggleFavorite(file, e)}
                          className={`p-1 rounded-lg cursor-pointer ios-spring-tool transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40 ${
                            file.isFavorite
                              ? 'text-amber-500'
                              : 'text-neutral-300 dark:text-neutral-600 hover:text-amber-500 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100'
                          }`}
                          title={file.isFavorite ? 'حذف از برگزیده‌ها' : 'افزودن به برگزیده‌ها'}
                          aria-label={file.isFavorite ? 'حذف از برگزیده‌ها' : 'افزودن به برگزیده‌ها'}
                        >
                          <Star className={`w-3.5 h-3.5 ${file.isFavorite ? 'fill-amber-400 text-amber-500' : ''}`} />
                        </button>

                        <div className="relative">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMenuFileId(isMenuOpen ? null : file.id);
                            }}
                            className={`p-1 rounded-lg text-neutral-400 dark:text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer ios-spring-tool transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/25 dark:focus-visible:ring-white/25 ${
                              isMenuOpen ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white' : ''
                            }`}
                            title="عملیات فایل"
                            aria-label="عملیات فایل"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>
                          {renderMenuPopover()}
                        </div>
                      </div>
                    </div>

                    {/* Middle: Bold Title Only */}
                    <div className="flex-1 flex items-start">
                      <h3
                        className="text-sm font-extrabold text-neutral-900 dark:text-neutral-100 group-hover:text-black dark:group-hover:text-white line-clamp-2 leading-snug tracking-tight"
                        title={file.name}
                      >
                        <HighlightedText text={cleanFileName(file.name)} query={deferredSearchQuery} />
                      </h3>
                    </div>

                    {/* Bottom: Compact Progress Footer */}
                    <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800/80 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                        <span className="text-neutral-500 dark:text-neutral-400 truncate">
                          {pageCount > 0 ? `صفحه ${currentPage} از ${pageCount}` : 'آماده مطالعه'}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 shrink-0 ${
                            isCompleted
                              ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                              : pageCount > 0
                              ? 'text-neutral-700 dark:text-neutral-200 font-semibold'
                              : 'text-neutral-400 dark:text-neutral-500'
                          }`}
                        >
                          {isCompleted ? (
                            <>
                              <CheckCircle2 className="w-3 h-3" />
                              <span>تکمیل شد</span>
                            </>
                          ) : pageCount > 0 ? (
                            `${percent}%`
                          ) : (
                            '0%'
                          )}
                        </span>
                      </div>

                      <div className="w-full h-1 bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isCompleted
                              ? 'bg-emerald-500'
                              : percent > 0
                              ? 'bg-neutral-900 dark:bg-neutral-200'
                              : 'bg-transparent'
                          }`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        </div>
      </main>
    </div>
  );
});
