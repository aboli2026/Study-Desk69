import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Columns2, Rows2, Trash2 } from 'lucide-react';
import {
  deleteTableColumn,
  deleteTableRow,
  getTableWrapper,
  removeTableElement,
} from '../utils/richTableActions';

interface RichTableControlsProps {
  editorRef: React.RefObject<HTMLDivElement | null>;
  onContentChange: (html: string) => void;
  zIndexClass?: string;
}

interface ActiveTableTarget {
  cell: HTMLTableCellElement;
  table: HTMLTableElement;
  top: number;
  right: number;
}

export const RichTableControls: React.FC<RichTableControlsProps> = ({
  editorRef,
  onContentChange,
  zIndexClass = 'z-[10000]',
}) => {
  const [target, setTarget] = useState<ActiveTableTarget | null>(null);

  const computeAndSetTarget = useCallback((cell: HTMLTableCellElement | null) => {
    const editor = editorRef.current;
    if (!editor || !cell || !editor.contains(cell)) {
      setTarget(null);
      return;
    }
    const table = cell.closest('table') as HTMLTableElement | null;
    if (!table || !editor.contains(table)) {
      setTarget(null);
      return;
    }

    const wrap = getTableWrapper(table);
    const wrapRect = wrap.getBoundingClientRect();
    const editorRect = editor.getBoundingClientRect();

    // Hide if table has scrolled completely outside editor/viewport bounds
    if (
      wrapRect.width === 0 ||
      wrapRect.height === 0 ||
      wrapRect.bottom < Math.max(0, editorRect.top) ||
      wrapRect.top > Math.min(window.innerHeight, editorRect.bottom)
    ) {
      setTarget(null);
      return;
    }

    const barHeight = 32;
    const preferredTop = wrapRect.top - barHeight - 6;
    const minTop = Math.max(8, editorRect.top + 4);
    const top =
      preferredTop >= minTop
        ? preferredTop
        : Math.min(window.innerHeight - barHeight - 8, wrapRect.top + 6);

    const clampedRightEdge = Math.min(window.innerWidth - 8, Math.max(220, wrapRect.right));
    const right = Math.max(8, window.innerWidth - clampedRightEdge);

    setTarget((prev) => {
      if (
        prev &&
        prev.cell === cell &&
        prev.table === table &&
        Math.abs(prev.top - top) < 1 &&
        Math.abs(prev.right - right) < 1
      ) {
        return prev;
      }
      return { cell, table, top, right };
    });
  }, [editorRef]);

  const syncFromSelection = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) {
      setTarget(null);
      return;
    }

    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) {
      setTarget(null);
      return;
    }

    const anchorNode = sel.anchorNode;
    if (!anchorNode || !editor.contains(anchorNode)) {
      setTarget(null);
      return;
    }

    const el = anchorNode instanceof HTMLElement ? anchorNode : anchorNode.parentElement;
    const cell = el?.closest('td, th') as HTMLTableCellElement | null;
    computeAndSetTarget(cell);
  }, [editorRef, computeAndSetTarget]);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) {
      setTarget(null);
      return;
    }

    const handleSelectionOrFocus = () => {
      syncFromSelection();
    };

    const handleFocusOut = (e: FocusEvent) => {
      const next = e.relatedTarget as Node | null;
      if (next && editor.contains(next)) return;
      // Keep target cleared when focus genuinely leaves editor to non-toolbar elements
      setTimeout(() => {
        const sel = window.getSelection();
        if (!sel || !sel.anchorNode || !editor.contains(sel.anchorNode)) {
          setTarget(null);
        }
      }, 0);
    };

    const handleScrollOrResize = () => {
      syncFromSelection();
    };

    const mo =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => {
            syncFromSelection();
          })
        : null;
    mo?.observe(editor, { childList: true, subtree: true });

    document.addEventListener('selectionchange', handleSelectionOrFocus);
    editor.addEventListener('mouseup', handleSelectionOrFocus);
    editor.addEventListener('keyup', handleSelectionOrFocus);
    editor.addEventListener('input', handleSelectionOrFocus);
    editor.addEventListener('focusout', handleFocusOut);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      mo?.disconnect();
      document.removeEventListener('selectionchange', handleSelectionOrFocus);
      editor.removeEventListener('mouseup', handleSelectionOrFocus);
      editor.removeEventListener('keyup', handleSelectionOrFocus);
      editor.removeEventListener('input', handleSelectionOrFocus);
      editor.removeEventListener('focusout', handleFocusOut);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [editorRef, syncFromSelection]);

  if (!target || typeof document === 'undefined') return null;

  const handleDeleteRow = () => {
    const editor = editorRef.current;
    if (!editor) return;
    if (deleteTableRow(editor, target.cell)) {
      onContentChange(editor.innerHTML);
      requestAnimationFrame(syncFromSelection);
    }
  };

  const handleDeleteColumn = () => {
    const editor = editorRef.current;
    if (!editor) return;
    if (deleteTableColumn(editor, target.cell)) {
      onContentChange(editor.innerHTML);
      requestAnimationFrame(syncFromSelection);
    }
  };

  const handleDeleteTable = () => {
    const editor = editorRef.current;
    if (!editor) return;
    if (removeTableElement(editor, target.table)) {
      onContentChange(editor.innerHTML);
      setTarget(null);
    }
  };

  return createPortal(
    <div
      dir="rtl"
      style={{
        top: `${target.top}px`,
        right: `${target.right}px`,
      }}
      onMouseDown={(e) => {
        // Keep contentEditable focus & active cell intact while clicking action buttons
        e.preventDefault();
        e.stopPropagation();
      }}
      onClick={(e) => e.stopPropagation()}
      className={`fixed ${zIndexClass} flex items-center gap-1 px-1.5 py-1 rounded-full bg-white dark:bg-neutral-900 border border-neutral-200/90 dark:border-neutral-700 shadow-[0_10px_28px_-4px_rgba(0,0,0,0.22)] dark:shadow-[0_10px_28px_-4px_rgba(0,0,0,0.72)] select-none animate-ios-jelly`}
    >
      <button
        type="button"
        onClick={handleDeleteRow}
        className="flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-950 dark:hover:text-white cursor-pointer transition-colors whitespace-nowrap"
        title="حذف همین ردیف (سطر افقی)"
      >
        <Rows2 className="w-3 h-3 shrink-0" />
        <span>حذف ردیف</span>
      </button>

      <div className="w-px h-3.5 bg-neutral-200 dark:bg-neutral-700 shrink-0" />

      <button
        type="button"
        onClick={handleDeleteColumn}
        className="flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-950 dark:hover:text-white cursor-pointer transition-colors whitespace-nowrap"
        title="حذف همین ستون (عمودی)"
      >
        <Columns2 className="w-3 h-3 shrink-0" />
        <span>حذف ستون</span>
      </button>

      <div className="w-px h-3.5 bg-neutral-200 dark:bg-neutral-700 shrink-0" />

      <button
        type="button"
        onClick={handleDeleteTable}
        className="flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 cursor-pointer transition-colors whitespace-nowrap"
        title="حذف کامل این جدول"
      >
        <Trash2 className="w-3 h-3 shrink-0" />
        <span>حذف جدول</span>
      </button>
    </div>,
    document.body
  );
};
