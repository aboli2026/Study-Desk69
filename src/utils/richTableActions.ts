import React from 'react';

const ZERO_WIDTH_AND_SPACE_RE = /[\s\u200B-\u200D\uFEFF\u00A0]/g;

export function getTableWrapper(table: HTMLTableElement): HTMLElement {
  const parent = table.parentElement;
  if (parent && parent.classList.contains('study-table-wrap')) {
    return parent;
  }
  return table;
}

export function isElementEmptyOfContent(el: Element): boolean {
  if (el.querySelector('img, svg, hr, video, canvas')) {
    return false;
  }
  const text = (el.textContent || '').replace(ZERO_WIDTH_AND_SPACE_RE, '');
  return text.length === 0;
}

function setCaretAtStartOfNode(node: Node): void {
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();

  if (node.nodeType === Node.TEXT_NODE) {
    range.setStart(node, 0);
  } else if (node instanceof HTMLElement) {
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const firstText = walker.nextNode();
    if (firstText) {
      range.setStart(firstText, 0);
    } else {
      range.setStart(node, 0);
    }
  } else {
    range.setStart(node, 0);
  }
  range.collapse(true);
  sel.removeAllRanges();
  sel.addRange(range);
}

function setCaretAtEndOfNode(node: Node): void {
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();

  if (node.nodeType === Node.TEXT_NODE) {
    const len = (node.textContent || '').length;
    range.setStart(node, len);
  } else if (node instanceof HTMLElement) {
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    let lastText: Node | null = null;
    while (walker.nextNode()) {
      lastText = walker.currentNode;
    }
    if (lastText) {
      range.setStart(lastText, (lastText.textContent || '').length);
    } else {
      range.setStart(node, node.childNodes.length);
    }
  } else {
    range.setStart(node, 0);
  }
  range.collapse(true);
  sel.removeAllRanges();
  sel.addRange(range);
}

export function normalizeEmptyEditor(editor: HTMLElement): boolean {
  if (editor.querySelector('table, img, ul, ol, blockquote, pre, hr')) {
    return false;
  }
  const text = (editor.textContent || '').replace(ZERO_WIDTH_AND_SPACE_RE, '');
  if (text.length === 0) {
    if (editor.innerHTML !== '') {
      editor.innerHTML = '';
    }
    const sel = window.getSelection();
    if (sel) {
      const range = document.createRange();
      range.setStart(editor, 0);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
    }
    return true;
  }
  return false;
}

function removeEmptySection(section: Element | null): void {
  if (!section) return;
  const tag = section.tagName;
  if (
    (tag === 'THEAD' || tag === 'TBODY' || tag === 'TFOOT') &&
    section.querySelectorAll('tr').length === 0
  ) {
    section.remove();
  }
}

export function removeTableElement(editor: HTMLElement, table: HTMLTableElement): boolean {
  if (!editor.contains(table)) return false;

  const wrap = getTableWrapper(table);
  const parent = wrap.parentNode;
  if (!parent) return false;

  const nextSib = wrap.nextSibling;
  const prevSib = wrap.previousSibling;

  wrap.remove();
  editor.focus();

  if (normalizeEmptyEditor(editor)) {
    return true;
  }

  if (nextSib && editor.contains(nextSib)) {
    setCaretAtStartOfNode(nextSib);
  } else if (prevSib && editor.contains(prevSib)) {
    setCaretAtEndOfNode(prevSib);
  } else {
    const fallbackLine = document.createElement('div');
    fallbackLine.appendChild(document.createElement('br'));
    editor.appendChild(fallbackLine);
    setCaretAtStartOfNode(fallbackLine);
  }

  return true;
}

function getCellVisualColIndex(row: HTMLTableRowElement, targetCell: HTMLTableCellElement): number {
  let colIndex = 0;
  const cells = Array.from(row.cells);
  for (const c of cells) {
    if (c === targetCell) return colIndex;
    colIndex += Math.max(1, c.colSpan || 1);
  }
  return colIndex;
}

function getRowVisualColCount(row: HTMLTableRowElement): number {
  return Array.from(row.cells).reduce((sum, c) => sum + Math.max(1, c.colSpan || 1), 0);
}

function getCellAtVisualCol(row: HTMLTableRowElement, targetCol: number): HTMLTableCellElement | null {
  let colCursor = 0;
  const cells = Array.from(row.cells);
  for (const c of cells) {
    const span = Math.max(1, c.colSpan || 1);
    if (colCursor <= targetCol && targetCol < colCursor + span) {
      return c;
    }
    colCursor += span;
  }
  return cells[cells.length - 1] || null;
}

export function deleteTableRow(editor: HTMLElement, cell: HTMLTableCellElement): boolean {
  const row = cell.closest('tr');
  const table = cell.closest('table');
  if (!row || !table || !editor.contains(table)) return false;

  const allRows = Array.from(table.querySelectorAll('tr'));
  if (allRows.length <= 1) {
    return removeTableElement(editor, table);
  }

  const rowIdx = allRows.indexOf(row);
  const targetCol = getCellVisualColIndex(row, cell);
  const nextFocusRow = allRows[rowIdx + 1] || allRows[rowIdx - 1] || null;
  const section = row.parentElement;

  row.remove();
  removeEmptySection(section);

  if (table.querySelectorAll('tr').length === 0) {
    return removeTableElement(editor, table);
  }

  editor.focus();
  if (nextFocusRow && table.contains(nextFocusRow)) {
    const focusCell = getCellAtVisualCol(nextFocusRow, targetCol);
    if (focusCell) {
      setCaretAtStartOfNode(focusCell);
    }
  }

  return true;
}

export function deleteTableColumn(editor: HTMLElement, cell: HTMLTableCellElement): boolean {
  const row = cell.closest('tr');
  const table = cell.closest('table');
  if (!row || !table || !editor.contains(table)) return false;

  const allRows = Array.from(table.querySelectorAll('tr'));
  const maxCols = allRows.reduce((max, r) => Math.max(max, getRowVisualColCount(r)), 0);
  if (maxCols <= 1) {
    return removeTableElement(editor, table);
  }

  const targetCol = getCellVisualColIndex(row, cell);

  for (const r of allRows) {
    let colCursor = 0;
    const cells = Array.from(r.cells);
    for (const c of cells) {
      const span = Math.max(1, c.colSpan || 1);
      if (colCursor <= targetCol && targetCol < colCursor + span) {
        if (span > 1) {
          c.colSpan = span - 1;
        } else {
          c.remove();
        }
        break;
      }
      colCursor += span;
    }

    if (r.cells.length === 0) {
      const section = r.parentElement;
      r.remove();
      removeEmptySection(section);
    }
  }

  if (table.querySelectorAll('tr').length === 0) {
    return removeTableElement(editor, table);
  }

  editor.focus();
  const focusRow = table.contains(row) ? row : table.querySelector('tr');
  if (focusRow) {
    const nextCell =
      getCellAtVisualCol(focusRow, Math.max(0, targetCol - 1)) ||
      getCellAtVisualCol(focusRow, 0);
    if (nextCell) {
      setCaretAtStartOfNode(nextCell);
    }
  }

  return true;
}

export function cleanupEmptyTablesInEditor(editor: HTMLElement): boolean {
  const tables = Array.from(editor.querySelectorAll('table'));
  let removedAny = false;

  for (const table of tables) {
    if (isElementEmptyOfContent(table)) {
      const wrap = getTableWrapper(table);
      const nextSib = wrap.nextSibling;
      const prevSib = wrap.previousSibling;
      wrap.remove();
      removedAny = true;

      if (!normalizeEmptyEditor(editor)) {
        if (nextSib && editor.contains(nextSib)) {
          setCaretAtStartOfNode(nextSib);
        } else if (prevSib && editor.contains(prevSib)) {
          setCaretAtEndOfNode(prevSib);
        }
      }
    }
  }

  return removedAny;
}

function isRangeCoveringAllTableContent(table: HTMLTableElement, range: Range): boolean {
  if (isElementEmptyOfContent(table)) {
    return range.intersectsNode(table);
  }

  const nonEmptyTextNodes: Text[] = [];
  const walker = document.createTreeWalker(table, NodeFilter.SHOW_TEXT);
  let curr = walker.nextNode();
  while (curr) {
    if (curr instanceof Text && (curr.textContent || '').replace(ZERO_WIDTH_AND_SPACE_RE, '').length > 0) {
      nonEmptyTextNodes.push(curr);
    }
    curr = walker.nextNode();
  }

  const images = Array.from(table.querySelectorAll('img'));

  for (const tn of nonEmptyTextNodes) {
    if (!range.intersectsNode(tn)) return false;
  }
  for (const img of images) {
    if (!range.intersectsNode(img)) return false;
  }

  if (nonEmptyTextNodes.length > 0) {
    const firstText = nonEmptyTextNodes[0];
    const lastText = nonEmptyTextNodes[nonEmptyTextNodes.length - 1];

    const firstRange = document.createRange();
    firstRange.setStart(firstText, 0);
    firstRange.collapse(true);
    if (range.compareBoundaryPoints(Range.START_TO_START, firstRange) > 0) {
      return false;
    }

    const lastTextLen = (lastText.textContent || '').length;
    const lastRange = document.createRange();
    lastRange.setStart(lastText, lastTextLen);
    lastRange.collapse(true);
    if (range.compareBoundaryPoints(Range.END_TO_END, lastRange) < 0) {
      return false;
    }
  }

  return true;
}

function getAdjacentTableWrapperFromCollapsedCaret(
  editor: HTMLElement,
  range: Range,
  direction: 'backward' | 'forward'
): HTMLElement | null {
  let node: Node | null = range.startContainer;
  const offset = range.startOffset;

  if (node === editor) {
    const idx = direction === 'backward' ? offset - 1 : offset;
    const sibling = editor.childNodes[idx];
    if (sibling instanceof HTMLElement && sibling.classList.contains('study-table-wrap')) {
      return sibling;
    }
    return null;
  }

  // Only trigger if caret is at the very edge of the sibling block next to .study-table-wrap
  if (direction === 'backward') {
    if (node.nodeType === Node.TEXT_NODE && offset > 0) return null;
    while (node && node.parentNode !== editor) {
      if (node.previousSibling) {
        const prev = node.previousSibling;
        if (prev instanceof HTMLElement && prev.classList.contains('study-table-wrap')) {
          return prev;
        }
        return null;
      }
      node = node.parentNode;
    }
    const prev = node?.previousSibling;
    if (prev instanceof HTMLElement && prev.classList.contains('study-table-wrap')) {
      return prev;
    }
  } else {
    if (node.nodeType === Node.TEXT_NODE && offset < (node.textContent || '').length) return null;
    while (node && node.parentNode !== editor) {
      if (node.nextSibling) {
        const next = node.nextSibling;
        if (next instanceof HTMLElement && next.classList.contains('study-table-wrap')) {
          return next;
        }
        return null;
      }
      node = node.parentNode;
    }
    const next = node?.nextSibling;
    if (next instanceof HTMLElement && next.classList.contains('study-table-wrap')) {
      return next;
    }
  }

  return null;
}

export function handleRichEditorTableKeyDown(
  e: React.KeyboardEvent<HTMLDivElement>,
  onSynced: (html: string) => void
): boolean {
  if (e.key !== 'Backspace' && e.key !== 'Delete') {
    return false;
  }

  const editor = e.currentTarget;
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return false;

  const range = sel.getRangeAt(0);
  if (!editor.contains(range.commonAncestorContainer)) return false;

  // 1. Selection spans across text / table(s)
  if (!range.collapsed) {
    const tables = Array.from(editor.querySelectorAll('table'));
    const intersecting = tables.filter((t) => range.intersectsNode(t) || range.intersectsNode(getTableWrapper(t)));
    if (intersecting.length === 0) return false;

    const coveredTables = intersecting.filter((t) => isRangeCoveringAllTableContent(t, range));

    if (coveredTables.length > 0) {
      // Single table completely selected inside its own cells
      if (
        coveredTables.length === 1 &&
        intersecting.length === 1 &&
        coveredTables[0].contains(range.startContainer) &&
        coveredTables[0].contains(range.endContainer)
      ) {
        e.preventDefault();
        removeTableElement(editor, coveredTables[0]);
        onSynced(editor.innerHTML);
        return true;
      }

      // Selection spans outside table (e.g. Ctrl+A or text + table + text)
      e.preventDefault();
      for (const table of coveredTables) {
        const wrap = getTableWrapper(table);
        if (table.contains(range.startContainer) || wrap.contains(range.startContainer)) {
          range.setStartBefore(wrap);
        }
        if (table.contains(range.endContainer) || wrap.contains(range.endContainer)) {
          range.setEndAfter(wrap);
        }
      }

      range.deleteContents();
      for (const table of coveredTables) {
        if (editor.contains(table)) {
          getTableWrapper(table).remove();
        }
      }
      cleanupEmptyTablesInEditor(editor);

      if (!normalizeEmptyEditor(editor)) {
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
      }

      onSynced(editor.innerHTML);
      return true;
    }

    // Partial selection inside table: let native deletion run, then strip table if all cells became empty
    queueMicrotask(() => {
      if (cleanupEmptyTablesInEditor(editor)) {
        onSynced(editor.innerHTML);
      }
    });
    return false;
  }

  // 2. Collapsed caret inside a table cell
  const anchorEl =
    range.startContainer instanceof HTMLElement
      ? range.startContainer
      : range.startContainer.parentElement;
  const cell = anchorEl?.closest('td, th') as HTMLTableCellElement | null;
  const table = cell?.closest('table') as HTMLTableElement | null;

  if (cell && table && editor.contains(table)) {
    if (isElementEmptyOfContent(table)) {
      e.preventDefault();
      removeTableElement(editor, table);
      onSynced(editor.innerHTML);
      return true;
    }

    const row = cell.closest('tr') as HTMLTableRowElement | null;
    if (row && isElementEmptyOfContent(row)) {
      e.preventDefault();
      deleteTableRow(editor, cell);
      onSynced(editor.innerHTML);
      return true;
    }

    // After native character delete, remove table if it just became completely empty
    queueMicrotask(() => {
      if (cleanupEmptyTablesInEditor(editor)) {
        onSynced(editor.innerHTML);
      }
    });
    return false;
  }

  // 3. Collapsed caret immediately adjacent to an empty table wrapper
  const adjWrap = getAdjacentTableWrapperFromCollapsedCaret(
    editor,
    range,
    e.key === 'Backspace' ? 'backward' : 'forward'
  );
  if (adjWrap) {
    const adjTable = adjWrap.querySelector('table');
    if (adjTable && isElementEmptyOfContent(adjTable)) {
      e.preventDefault();
      removeTableElement(editor, adjTable);
      onSynced(editor.innerHTML);
      return true;
    }
  }

  return false;
}
