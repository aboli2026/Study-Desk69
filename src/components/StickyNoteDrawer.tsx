import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Trash2,
  Check,
  Bold,
  Clock,
  Bookmark,
  Image as ImageIcon,
  Loader2,
  ZoomIn,
  Plus,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { StickyNoteItem, formatDisplayDate } from '../types';
import {
  cleanPlainTitleText,
  extractCleanHtmlFromClipboard,
  htmlToCleanPlainText,
  insertCleanHtmlAtCursor,
  normalizeStickyContentToHtml,
} from '../utils/richPaste';
import { ImageZoomLightbox } from './ImageZoomLightbox';
import { RichTableControls } from './RichTableControls';
import {
  cleanupEmptyTablesInEditor,
  handleRichEditorTableKeyDown,
} from '../utils/richTableActions';

interface StickyNoteDrawerProps {
  note: StickyNoteItem | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: (note: StickyNoteItem) => void;
  onDelete: (id: string) => void;
  allNotes?: StickyNoteItem[];
  onSelectNote?: (note: StickyNoteItem) => void;
  onNavigateToPage?: (pageNumber: number) => void;
  fileName?: string;
}

const PRESET_COLORS = [
  { bg: '#fef08a', text: '#000000', name: 'زرد کلاسیک' },
  { bg: '#bbf7d0', text: '#000000', name: 'سبز نعنایی' },
  { bg: '#fed7aa', text: '#000000', name: 'هلویی' },
  { bg: '#bae6fd', text: '#000000', name: 'آبی آسمانی' },
  { bg: '#e9d5ff', text: '#000000', name: 'یاسی' },
  { bg: '#fecdd3', text: '#000000', name: 'صورتی روشن' },
  { bg: '#f5f5f5', text: '#000000', name: 'طوسی خنثی' },
];

/**
 * Compresses an image file before storing as base64 string
 */
async function compressImage(
  file: File,
  maxWidth = 1600,
  maxHeight = 1600,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('فایل انتخاب شده تصویر نیست.'));
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxWidth || height > maxHeight) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(e.target?.result as string);
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

const StickyNoteDrawerComponent: React.FC<StickyNoteDrawerProps> = ({
  note,
  isOpen,
  onClose,
  onUpdate,
  onDelete,
  allNotes,
  onSelectNote,
  onNavigateToPage,
  fileName,
}) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [color, setColor] = useState('#fef08a');
  const [textColor, setTextColor] = useState('#000000');
  const [isBold, setIsBold] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [showDeleteNoteConfirm, setShowDeleteNoteConfirm] = useState(false);
  const [showDeleteAllImagesConfirm, setShowDeleteAllImagesConfirm] = useState(false);
  const [deleteImageIndexConfirm, setDeleteImageIndexConfirm] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const baselineContentRef = useRef<string>('');
  const loadedNoteIdRef = useRef<string | null>(null);
  const isDirtyRef = useRef<boolean>(false);
  const autoSaveTimeoutRef = useRef<any>(null);
  const latestDraftRef = useRef<{
    note: StickyNoteItem | null;
    title: string;
    content: string;
    color: string;
    isBold: boolean;
    images: string[];
  }>({
    note: null,
    title: '',
    content: '',
    color: '#fef08a',
    isBold: false,
    images: [],
  });

  const currentIndex = useMemo(
    () => (allNotes && note ? allNotes.findIndex((n) => n.id === note.id) : -1),
    [allNotes, note]
  );
  const hasMultipleNotes = Boolean(allNotes && allNotes.length > 1);
  const isContentEmpty = useMemo(
    () => htmlToCleanPlainText(content).trim() === '' && !/<img\b/i.test(content),
    [content]
  );

  const buildUpdatedNote = (trimText: boolean): StickyNoteItem | null => {
    const base = latestDraftRef.current.note;
    if (!base) return null;
    const rawTitle = latestDraftRef.current.title;
    const rawContent = editorRef.current ? editorRef.current.innerHTML : latestDraftRef.current.content;
    const isEffectivelyEmpty =
      htmlToCleanPlainText(rawContent).trim() === '' && !/<img\b/i.test(rawContent);
    const finalTitle = trimText
      ? cleanPlainTitleText(rawTitle) || 'یادداشت چسبان'
      : rawTitle || 'یادداشت چسبان';
    return {
      ...base,
      title: finalTitle,
      content: isEffectivelyEmpty ? '' : (trimText ? rawContent.trim() : rawContent),
      color: latestDraftRef.current.color,
      textColor: '#000000',
      isBold: latestDraftRef.current.isBold,
      images: latestDraftRef.current.images,
      imageUrl: latestDraftRef.current.images[0] || undefined,
    };
  };

  const handleNavigateNote = (direction: 'prev' | 'next') => {
    if (!allNotes || allNotes.length <= 1 || currentIndex === -1 || !note) return;
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
      autoSaveTimeoutRef.current = null;
    }
    const updated = buildUpdatedNote(true);
    if (updated) {
      isDirtyRef.current = false;
      onUpdate(updated);
    }

    const nextIndex =
      direction === 'next'
        ? (currentIndex + 1) % allNotes.length
        : (currentIndex - 1 + allNotes.length) % allNotes.length;
    const targetNote = allNotes[nextIndex];
    if (targetNote) {
      onSelectNote?.(targetNote);
      if (onNavigateToPage && targetNote.pageNumber) {
        onNavigateToPage(targetNote.pageNumber);
      }
    }
  };

  useEffect(() => {
    if (!isOpen || !note) {
      loadedNoteIdRef.current = null;
      baselineContentRef.current = '';
      isDirtyRef.current = false;
      return;
    }
    // Only reset local draft state when switching to a different note or opening drawer
    if (loadedNoteIdRef.current !== note.id) {
      loadedNoteIdRef.current = note.id;
      isDirtyRef.current = false;
      const normalizedHtml = normalizeStickyContentToHtml(note.content || '');
      baselineContentRef.current = normalizedHtml;
      setTitle(note.title || '');
      setContent(normalizedHtml);
      if (editorRef.current && editorRef.current.innerHTML !== normalizedHtml) {
        editorRef.current.innerHTML = normalizedHtml;
      }
      setColor(note.color || '#fef08a');
      setTextColor('#000000');
      setIsBold(Boolean(note.isBold));
      const initImages =
        note.images && note.images.length > 0
          ? note.images
          : note.imageUrl
          ? [note.imageUrl]
          : [];
      setImages(initImages);
      latestDraftRef.current = {
        note,
        title: note.title || '',
        content: normalizedHtml,
        color: note.color || '#fef08a',
        isBold: Boolean(note.isBold),
        images: initImages,
      };
    } else {
      latestDraftRef.current.note = note;
    }
  }, [note, isOpen]);

  // Keep latestDraftRef synchronized and auto-save edits while typing
  useEffect(() => {
    if (!isOpen || !note || loadedNoteIdRef.current !== note.id) return;
    latestDraftRef.current = {
      note,
      title,
      content,
      color,
      isBold,
      images,
    };

    const origImages =
      note.images && note.images.length > 0
        ? note.images
        : note.imageUrl
        ? [note.imageUrl]
        : [];
    const hasChanged =
      title !== (note.title || '') ||
      content !== baselineContentRef.current ||
      color !== (note.color || '#fef08a') ||
      isBold !== Boolean(note.isBold) ||
      images.length !== origImages.length ||
      images.some((img, idx) => img !== origImages[idx]);

    if (!hasChanged) return;
    isDirtyRef.current = true;

    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }
    autoSaveTimeoutRef.current = setTimeout(() => {
      if (!isDirtyRef.current) return;
      const updated = buildUpdatedNote(false);
      if (updated) {
        isDirtyRef.current = false;
        onUpdate(updated);
      }
    }, 400);

    return () => {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
      }
    };
  }, [title, content, color, isBold, images, isOpen, note, onUpdate]);

  // Flush unsaved sticky note edits immediately if page hides or unloads
  useEffect(() => {
    if (!isOpen) return;
    const flushNow = () => {
      if (isDirtyRef.current) {
        const updated = buildUpdatedNote(false);
        if (updated) {
          isDirtyRef.current = false;
          onUpdate(updated);
        }
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    window.addEventListener('pagehide', flushNow);
    window.addEventListener('beforeunload', flushNow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      window.removeEventListener('beforeunload', flushNow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isOpen, onUpdate]);

  if (!isOpen || !note) return null;

  const handleClose = () => {
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
      autoSaveTimeoutRef.current = null;
    }
    const origImages =
      note.images && note.images.length > 0
        ? note.images
        : note.imageUrl
        ? [note.imageUrl]
        : [];
    const hasChanged =
      isDirtyRef.current ||
      title !== note.title ||
      content !== baselineContentRef.current ||
      color !== note.color ||
      isBold !== Boolean(note.isBold) ||
      images.length !== origImages.length ||
      images.some((img, idx) => img !== origImages[idx]);

    if (note && hasChanged) {
      const updated = buildUpdatedNote(true);
      if (updated) {
        isDirtyRef.current = false;
        onUpdate(updated);
      }
    }
    onClose();
  };

  const handleSave = () => {
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
      autoSaveTimeoutRef.current = null;
    }
    const updated = buildUpdatedNote(true);
    if (updated) {
      isDirtyRef.current = false;
      onUpdate(updated);
    }
    onClose();
  };

  const handleOpenDeleteConfirm = () => {
    setShowDeleteNoteConfirm(true);
  };

  const handleConfirmDeleteNote = () => {
    setShowDeleteNoteConfirm(false);
    onDelete(note.id);
    onClose();
  };

  const handleSelectColor = (bg: string) => {
    setColor(bg);
    setTextColor('#000000');
  };

  const processMultipleImageFiles = async (files: File[]) => {
    const imageFiles = files.filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) return;
    try {
      setIsUploadingImage(true);
      const compressedList = await Promise.all(
        imageFiles.map((file) => compressImage(file))
      );
      setImages((prev) => [...prev, ...compressedList]);
    } catch (err) {
      console.error('Failed to process images:', err);
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      processMultipleImageFiles(files);
    }
    e.target.value = '';
  };

  const removeImage = (indexToRemove: number) => {
    setImages((prev) => prev.filter((_, idx) => idx !== indexToRemove));
    if (lightboxIndex === indexToRemove) {
      setLightboxIndex(null);
    }
  };

  const handleContentPaste = async (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = e.clipboardData?.items;
    const plainText = e.clipboardData?.getData('text/plain') || '';
    const htmlData = e.clipboardData?.getData('text/html') || '';

    if (items && !plainText && !htmlData) {
      const imageFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            imageFiles.push(file);
          }
        }
      }
      if (imageFiles.length > 0) {
        e.preventDefault();
        await processMultipleImageFiles(imageFiles);
        return;
      }
    }

    const pasted = extractCleanHtmlFromClipboard(e.clipboardData);
    if (pasted && pasted.html) {
      e.preventDefault();
      insertCleanHtmlAtCursor(e.currentTarget, pasted.html, pasted.isInline);
      setContent(e.currentTarget.innerHTML);
      return;
    }

    if (items) {
      const imageFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            imageFiles.push(file);
          }
        }
      }
      if (imageFiles.length > 0) {
        e.preventDefault();
        await processMultipleImageFiles(imageFiles);
      }
    }
  };

  const handleTitlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pastedText = e.clipboardData?.getData('text/plain');
    if (pastedText) {
      e.preventDefault();
      const cleaned = cleanPlainTitleText(pastedText);
      const target = e.currentTarget;

      let inserted = false;
      try {
        inserted = document.execCommand('insertText', false, cleaned);
      } catch {}

      if (inserted) {
        setTitle(target.value);
      } else {
        const start = target.selectionStart ?? target.value.length;
        const end = target.selectionEnd ?? target.value.length;
        const val = target.value;
        const updated = val.slice(0, start) + cleaned + val.slice(end);
        setTitle(updated);
        const newCursorPos = start + cleaned.length;
        requestAnimationFrame(() => {
          if (target) {
            target.setSelectionRange(newCursorPos, newCursorPos);
          }
        });
      }
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length > 0) {
      processMultipleImageFiles(files);
    }
  };

  const drawerMarkup = (
    <>
      <div
        className="fixed inset-0 z-[9999] overflow-hidden select-none bg-black/50 dark:bg-black/70 backdrop-blur-2xs flex justify-end"
        onClick={handleClose}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingOver(true);
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={handleDrop}
        dir="rtl"
      >
        <div
          className={`w-full sm:w-[600px] md:w-[680px] lg:w-[740px] max-w-full h-full bg-white dark:bg-neutral-900 dark:border-r dark:border-neutral-800 shadow-[0_24px_60px_-8px_rgba(0,0,0,0.28)] dark:shadow-[0_24px_60px_-8px_rgba(0,0,0,0.75)] flex flex-col justify-between animate-in slide-in-from-left duration-250 ${
            isDraggingOver ? 'ring-4 ring-blue-500/50' : ''
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Hidden Multi-File Input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleFileChange}
          />

          {/* Drawer Header */}
          <div className="px-4 py-2.5 flex items-center justify-between bg-white dark:bg-neutral-900 border-b border-neutral-100 dark:border-neutral-800 relative z-10 shrink-0 gap-2">
            <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
              <div
                className="w-3 h-3 rounded-full ring-2 ring-white dark:ring-neutral-800 shadow-xs shrink-0"
                style={{ backgroundColor: color }}
              />
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5 truncate">
                  <Bookmark className="w-3.5 h-3.5 text-neutral-600 dark:text-neutral-400 shrink-0" />
                  <span className="truncate">
                    {fileName ? `${fileName} - ` : ''}یادداشت صفحه {note.pageNumber}
                  </span>
                </h3>
                {note.createdAt && (
                  <p className="text-[10px] text-neutral-400 dark:text-neutral-500 font-mono flex items-center gap-1 mt-0.5">
                    <Clock className="w-2.5 h-2.5 shrink-0" />
                    <span>{formatDisplayDate(note.createdAt)}</span>
                  </p>
                )}
              </div>

              {/* Navigation between notes in this document */}
              {hasMultipleNotes && currentIndex !== -1 && (
                <div className="flex items-center gap-1 mr-1 px-2 py-0.5 bg-neutral-100/85 dark:bg-neutral-800 rounded-full text-xs font-mono text-neutral-600 dark:text-neutral-300">
                  <button
                    type="button"
                    onClick={() => handleNavigateNote('prev')}
                    className="p-0.5 hover:text-neutral-900 hover:bg-neutral-200/70 dark:hover:text-white dark:hover:bg-neutral-700 rounded-full cursor-pointer transition-colors"
                    title="یادداشت قبلی"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <span className="tabular-nums font-semibold px-1 text-[11px]">
                    {currentIndex + 1} از {allNotes!.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleNavigateNote('next')}
                    className="p-0.5 hover:text-neutral-900 hover:bg-neutral-200/70 dark:hover:text-white dark:hover:bg-neutral-700 rounded-full cursor-pointer transition-colors"
                    title="یادداشت بعدی"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleOpenDeleteConfirm}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 dark:text-neutral-500 dark:hover:text-rose-400 dark:hover:bg-rose-950/60 cursor-pointer ios-spring-btn"
                title="حذف یادداشت"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                onClick={handleClose}
                className="w-8 h-8 rounded-full bg-rose-500 hover:bg-rose-600 active:scale-90 text-white flex items-center justify-center cursor-pointer shadow-sm shadow-rose-500/25 ios-spring-btn transition-transform"
                title="خروج و بستن"
                aria-label="خروج و بستن"
              >
                <X className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>
          </div>

          {/* Drawer Body Form - Tight chrome so the sticky textbox stretches full height */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col gap-2.5">
            {/* Compact Note Title */}
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onPaste={handleTitlePaste}
              placeholder="عنوان یادداشت..."
              aria-label="عنوان یادداشت"
              className="w-full px-3.5 py-2 text-sm sm:text-base bg-neutral-100/80 dark:bg-neutral-800 border border-neutral-200/80 dark:border-neutral-700/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-neutral-900/15 dark:focus:ring-white/20 focus:border-neutral-400 dark:focus:border-neutral-500 focus:bg-white dark:focus:bg-neutral-800 transition-colors font-semibold text-neutral-950 dark:text-neutral-100 dark:placeholder:text-neutral-500 text-right shrink-0"
              dir="rtl"
            />

            {/* Unified Compact Bar: Color Swatches + Formatting & Image Tools */}
            <div className="flex items-center justify-between gap-2 flex-wrap shrink-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                {PRESET_COLORS.map((preset) => {
                  const isSelected = color === preset.bg;
                  return (
                    <button
                      key={preset.bg}
                      type="button"
                      onClick={() => handleSelectColor(preset.bg)}
                      className={`w-6 h-6 rounded-full flex items-center justify-center cursor-pointer ios-spring-tool transition-transform shadow-2xs ${
                        isSelected
                          ? 'scale-110 ring-2 ring-neutral-900 dark:ring-white ring-offset-1 dark:ring-offset-neutral-900'
                          : 'hover:scale-105 opacity-85 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: preset.bg }}
                      title={preset.name}
                      aria-label={preset.name}
                    >
                      {isSelected && (
                        <Check
                          className="w-3 h-3"
                          style={{ color: preset.text }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setIsBold(!isBold)}
                  className={`flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg cursor-pointer ios-spring-btn transition-colors ${
                    isBold
                      ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 shadow-xs'
                      : 'bg-neutral-100/85 text-neutral-700 hover:bg-neutral-200/80 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700'
                  }`}
                  title="متن بولد (ضخیم)"
                >
                  <Bold className="w-3.5 h-3.5" />
                  <span>بولد</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingImage}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-neutral-100/85 hover:bg-neutral-200/80 text-neutral-800 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:text-neutral-100 cursor-pointer ios-spring-btn transition-colors"
                  title="انتخاب یا پیست چند عکس در استیکی‌نوت"
                >
                  {isUploadingImage ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600 dark:text-blue-400" />
                  ) : (
                    <ImageIcon className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  )}
                  <span>{images.length > 0 ? `عکس (${images.length})` : 'افزودن عکس'}</span>
                </button>

                {images.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowDeleteAllImagesConfirm(true)}
                    className="flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 dark:text-rose-400 dark:bg-rose-950/50 dark:hover:bg-rose-950/80 cursor-pointer transition-colors"
                    title="حذف تمام عکس‌ها"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">حذف عکس‌ها</span>
                  </button>
                )}
              </div>
            </div>

            {/* Unified Sticky Note Canvas - Stretches across remaining drawer height */}
            <div
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  editorRef.current?.focus();
                }
              }}
              className="sticky-paper-box rounded-2xl p-3 sm:p-3.5 border border-black/15 shadow-[0_6px_18px_-4px_rgba(0,0,0,0.10),0_2px_6px_-1px_rgba(0,0,0,0.05)] flex-1 flex flex-col min-h-[300px] min-w-0 transition-colors cursor-text"
              style={{ backgroundColor: color }}
            >
              {/* Rich ContentEditable Note Paper (renders ChatGPT tables, lists, & formatted text cleanly) */}
              <div className="relative flex-1 flex flex-col min-h-0 min-w-0">
                {isContentEmpty && (
                  <div
                    className="absolute inset-0 px-1 py-0.5 text-sm sm:text-base leading-relaxed text-neutral-600/65 pointer-events-none select-none text-right"
                    dir="rtl"
                  >
                    متن یادداشت، نکته یا خلاصه درس را بنویسید (می‌توانید متن و جدول‌های چت‌جی‌پی‌تی یا عکس با Ctrl+V پیست کنید)...
                  </div>
                )}
                <div
                  ref={editorRef}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={(e) => {
                    const el = e.currentTarget;
                    const inputType = (e.nativeEvent as InputEvent)?.inputType || '';
                    if (inputType.startsWith('delete')) {
                      cleanupEmptyTablesInEditor(el);
                    }
                    setContent(el.innerHTML);
                  }}
                  onKeyDown={(e) => {
                    handleRichEditorTableKeyDown(e, (html) => setContent(html));
                  }}
                  onPaste={handleContentPaste}
                  className="study-rich-content w-full h-full bg-transparent border-none focus:outline-none text-sm sm:text-base leading-relaxed font-sans flex-1 min-h-0 text-right px-1 py-0.5 select-text overflow-y-auto custom-column-scroll text-neutral-950"
                  dir="rtl"
                  style={{
                    color: '#0a0a0a',
                    fontWeight: isBold ? 800 : 400,
                  }}
                />
                <RichTableControls
                  key={note.id}
                  editorRef={editorRef}
                  onContentChange={(html) => setContent(html)}
                  zIndexClass="z-[10000]"
                />
              </div>

              {/* Compact Image Preset Thumbnail Strip - Small, space-saving preview */}
              {images.length > 0 && (
                <div className="mt-2.5 pt-2.5 border-t border-black/10 shrink-0">
                  <div
                    className="flex items-center justify-between mb-1.5 text-xs font-bold text-neutral-950"
                    style={{ color: '#000000' }}
                  >
                    <span className="flex items-center gap-1.5 opacity-90">
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>تصاویر پیوست ({images.length})</span>
                      <span className="text-[10px] font-normal opacity-70">
                        (برای زوم کلیک کنید)
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-[11px] font-bold opacity-80 hover:opacity-100 flex items-center gap-1 cursor-pointer transition-opacity"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>افزودن عکس</span>
                    </button>
                  </div>

                  {/* Scrollable Compact Preset Thumbnails */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5 custom-column-scroll">
                    {images.map((img, idx) => (
                      <div
                        key={idx}
                        className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden border border-black/15 bg-white/80 group shadow-2xs shrink-0 cursor-pointer hover:ring-2 hover:ring-black/40 transition-all select-none"
                        onClick={() => setLightboxIndex(idx)}
                        title="کلیک برای باز شدن تمام‌صفحه با قابلیت زوم"
                      >
                        <img
                          src={img}
                          alt={`تصویر ${idx + 1}`}
                          className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105 pointer-events-none"
                          loading="lazy"
                        />
                        {/* Image Index Tag */}
                        <div className="absolute top-1 right-1 px-1.5 py-0.2 rounded-md bg-black/70 text-white text-[9px] font-mono font-bold backdrop-blur-xs">
                          {idx + 1}
                        </div>

                        {/* Hover Action Overlay */}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1 text-white">
                          <div className="p-1 rounded-md bg-black/50 text-white shadow-xs" title="زوم و بزرگ‌نمایی">
                            <ZoomIn className="w-3.5 h-3.5" />
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteImageIndexConfirm(idx);
                            }}
                            className="p-1 rounded-md bg-rose-600/90 hover:bg-rose-700 text-white cursor-pointer shadow-xs"
                            title="حذف این عکس"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}

                    {/* Add Image inline slot */}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl border-2 border-dashed border-black/20 hover:border-black/50 hover:bg-black/5 transition-all flex flex-col items-center justify-center gap-0.5 text-xs font-semibold cursor-pointer shrink-0"
                      style={{ color: textColor }}
                      title="افزودن تصویر جدید"
                    >
                      <Plus className="w-4 h-4 opacity-70" />
                      <span className="text-[10px] opacity-80 font-bold">+ عکس</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Drawer Footer Action */}
          <div className="px-4 py-2.5 bg-white dark:bg-neutral-900 border-t border-neutral-100 dark:border-neutral-800 relative z-10 shrink-0">
            <button
              onClick={handleSave}
              className="w-full py-2.5 sm:py-3 px-5 text-xs sm:text-sm font-bold text-white bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-950 rounded-xl flex items-center justify-center gap-2 shadow-sm cursor-pointer ios-spring-btn"
            >
              <Check className="w-4 h-4" />
              <span>ذخیره تغییرات</span>
            </button>
          </div>
        </div>
      </div>

      {/* Fullscreen Interactive Lightbox Modal with Pan & Zoom In / Zoom Out */}
      <ImageZoomLightbox
        images={images}
        initialIndex={lightboxIndex ?? 0}
        isOpen={lightboxIndex !== null}
        onClose={() => setLightboxIndex(null)}
        title={title || 'تصاویر پیوست یادداشت'}
      />

      {/* Delete Sticky Note Confirmation Modal */}
      {showDeleteNoteConfirm && (
        <div
          style={{ zIndex: 2147482000 }}
          className="fixed inset-0 z-[10050] bg-black/45 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          dir="rtl"
          onClick={(e) => {
            e.stopPropagation();
            setShowDeleteNoteConfirm(false);
          }}
        >
          <div
            className="bg-white dark:bg-neutral-900 dark:border dark:border-neutral-800 rounded-3xl max-w-sm w-full p-6 shadow-[0_24px_60px_-8px_rgba(0,0,0,0.28)] space-y-4 animate-ios-modal text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6 stroke-[2.2]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                حذف یادداشت چسبان
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 leading-relaxed">
                آیا از حذف این یادداشت چسبان ({fileName ? `${fileName} - ` : ''}صفحه {note.pageNumber}) اطمینان دارید؟ اطلاعات این یادداشت حذف شده و قابل بازیابی نخواهد بود.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteNoteConfirm(false)}
                className="flex-1 py-2.5 text-xs font-semibold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 dark:text-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 rounded-xl cursor-pointer ios-spring-btn transition-colors"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteNote}
                className="flex-1 py-2.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 active:bg-rose-800 rounded-xl shadow-md shadow-rose-600/25 cursor-pointer ios-spring-btn transition-colors"
              >
                بله، حذف شود
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete All Images Confirmation Modal */}
      {showDeleteAllImagesConfirm && (
        <div
          style={{ zIndex: 2147482000 }}
          className="fixed inset-0 z-[10050] bg-black/45 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          dir="rtl"
          onClick={(e) => {
            e.stopPropagation();
            setShowDeleteAllImagesConfirm(false);
          }}
        >
          <div
            className="bg-white dark:bg-neutral-900 dark:border dark:border-neutral-800 rounded-3xl max-w-sm w-full p-6 shadow-[0_24px_60px_-8px_rgba(0,0,0,0.28)] space-y-4 animate-ios-modal text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6 stroke-[2.2]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                حذف تمام عکس‌ها
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 leading-relaxed">
                آیا از حذف همه {images.length} تصویر پیوست‌شده به این یادداشت چسبان اطمینان دارید؟
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteAllImagesConfirm(false)}
                className="flex-1 py-2.5 text-xs font-semibold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 dark:text-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 rounded-xl cursor-pointer ios-spring-btn transition-colors"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => {
                  setImages([]);
                  setShowDeleteAllImagesConfirm(false);
                }}
                className="flex-1 py-2.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 active:bg-rose-800 rounded-xl shadow-md shadow-rose-600/25 cursor-pointer ios-spring-btn transition-colors"
              >
                بله، حذف همه
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Single Image Confirmation Modal */}
      {deleteImageIndexConfirm !== null && images[deleteImageIndexConfirm] && (
        <div
          style={{ zIndex: 2147482000 }}
          className="fixed inset-0 z-[10050] bg-black/45 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          dir="rtl"
          onClick={(e) => {
            e.stopPropagation();
            setDeleteImageIndexConfirm(null);
          }}
        >
          <div
            className="bg-white dark:bg-neutral-900 dark:border dark:border-neutral-800 rounded-3xl max-w-sm w-full p-6 shadow-[0_24px_60px_-8px_rgba(0,0,0,0.28)] space-y-4 animate-ios-modal text-center"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Image mini preview */}
            <div className="relative mx-auto w-24 h-24 rounded-2xl overflow-hidden shadow-md bg-neutral-100 dark:bg-neutral-800">
              <img
                src={images[deleteImageIndexConfirm]}
                alt="پیش‌نمایش تصویر جهت حذف"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-rose-950/20 flex items-center justify-center">
                <div className="w-8 h-8 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-md">
                  <Trash2 className="w-4 h-4" />
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                حذف تصویر
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 leading-relaxed">
                آیا از حذف این تصویر پیوست‌شده از برگه یادداشت اطمینان دارید؟
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteImageIndexConfirm(null)}
                className="flex-1 py-2.5 text-xs font-semibold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 dark:text-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 rounded-xl cursor-pointer ios-spring-btn transition-colors"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => {
                  if (deleteImageIndexConfirm !== null) {
                    removeImage(deleteImageIndexConfirm);
                    setDeleteImageIndexConfirm(null);
                  }
                }}
                className="flex-1 py-2.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 active:bg-rose-800 rounded-xl shadow-md shadow-rose-600/25 cursor-pointer ios-spring-btn transition-colors"
              >
                بله، حذف شود
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  return typeof document !== 'undefined' ? createPortal(drawerMarkup, document.body) : drawerMarkup;
};

export const StickyNoteDrawer = React.memo(StickyNoteDrawerComponent);
