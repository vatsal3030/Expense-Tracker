import PDFDocument from 'pdfkit';
import {
  PDF_COLORS,
  PDF_CHART_PALETTE,
  PDF_FONTS,
  PDF_MARGINS,
  formatPdfDateTime,
  registerOwinoFonts,
  safePdfText,
} from './tokens';

export type PdfDoc = InstanceType<typeof PDFDocument>;
export type PdfLayout = 'portrait' | 'landscape';
export type PdfTone = 'default' | 'credit' | 'debt' | 'warning' | 'muted';

export interface PdfDocumentMeta {
  title: string;
  subtitle?: string;
  docTypeBadge?: string;
  periodLabel?: string;
  scopeLabel?: string;
  currency?: string;
  generatedAt?: Date;
  subject?: string;
}

export interface KpiItem {
  label: string;
  value: string;
  sublabel?: string;
  tone?: PdfTone;
}

export interface TableColumn<Row extends Record<string, unknown>> {
  key: keyof Row & string;
  header: string;
  widthRatio: number;
  align?: 'left' | 'right' | 'center';
  mono?: boolean;
  bold?: boolean;
  multiline?: boolean;
  color?: string | ((row: Row) => string | undefined);
  format?: (value: unknown, row: Row) => string;
}

export interface TableOptions<Row extends Record<string, unknown>> {
  emptyTitle?: string;
  emptyMessage?: string;
  totalsRow?: Partial<Record<keyof Row & string, string>>;
  totalsLabelKey?: keyof Row & string;
  fontSize?: number;
  headerFontSize?: number;
  rowPaddingY?: number;
  minRowHeight?: number;
  zebra?: boolean;
}

export interface BarChartItem {
  label: string;
  value: number;
  formattedValue: string;
  percentage?: number;
  sublabel?: string;
  color?: string;
}

export interface ProgressCardItem {
  label: string;
  sublabel?: string;
  currentValue: string;
  targetValue: string;
  percentage: number;
  statusLabel: string;
  tone: PdfTone;
}

export function getContentWidth(doc: PdfDoc): number {
  return doc.page.width - doc.page.margins.left - doc.page.margins.right;
}

export function getMaxY(doc: PdfDoc): number {
  return doc.page.height - doc.page.margins.bottom;
}

function getTonePalette(tone: PdfTone = 'default') {
  switch (tone) {
    case 'credit':
      return {
        bg: PDF_COLORS.brandSoft,
        border: PDF_COLORS.brandBorder,
        accent: PDF_COLORS.brand,
        value: PDF_COLORS.brand,
      };
    case 'debt':
      return {
        bg: PDF_COLORS.debtSoft,
        border: PDF_COLORS.debtBorder,
        accent: PDF_COLORS.debt,
        value: PDF_COLORS.debt,
      };
    case 'warning':
      return {
        bg: PDF_COLORS.warningSoft,
        border: PDF_COLORS.warningBorder,
        accent: PDF_COLORS.warning,
        value: PDF_COLORS.warning,
      };
    case 'muted':
      return {
        bg: PDF_COLORS.surface,
        border: PDF_COLORS.border,
        accent: PDF_COLORS.subtle,
        value: PDF_COLORS.muted,
      };
    default:
      return {
        bg: PDF_COLORS.surface,
        border: PDF_COLORS.border,
        accent: PDF_COLORS.ink,
        value: PDF_COLORS.ink,
      };
  }
}

export function createOwinoPdf(options: {
  layout?: PdfLayout;
  title: string;
  subject?: string;
  creationDate?: Date;
}): PdfDoc {
  const doc = new PDFDocument({
    size: 'A4',
    layout: options.layout || 'portrait',
    margins: { ...PDF_MARGINS },
    bufferPages: true,
    autoFirstPage: true,
    info: {
      Title: safePdfText(options.title, { fallback: 'Owino Financial Document' }),
      Author: 'Owino',
      Creator: 'Owino Financial Ledger',
      Subject: safePdfText(options.subject || options.title, {
        fallback: 'Owino Financial Statement',
      }),
      CreationDate: options.creationDate || new Date(),
    },
  });

  registerOwinoFonts(doc);
  return doc;
}

/**
 * Ensures vertical space on the current page. Avoids adding a blank page if
 * already at the very top of a page.
 */
export function ensureSpace(doc: PdfDoc, neededHeight: number): boolean {
  const top = doc.page.margins.top;
  const maxY = getMaxY(doc);
  if (doc.y + neededHeight > maxY && doc.y > top + 2) {
    doc.addPage();
    doc.x = doc.page.margins.left;
    doc.y = top;
    return true;
  }
  return false;
}

/**
 * Draws the crisp vector Owino ledger mark inside a rounded dark square.
 */
export function drawOwinoMark(doc: PdfDoc, x: number, y: number, size = 28): void {
  const r = size * 0.24;
  doc.save();
  doc.roundedRect(x, y, size, size, r).fill(PDF_COLORS.ink);

  // Geometric ledger glyph in mint (#2FD39A)
  const pad = size * 0.24;
  const inner = size - pad * 2;
  const gx = x + pad;
  const gy = y + pad;
  const barH = Math.max(2, size * 0.11);

  doc.roundedRect(gx, gy, inner, barH, barH / 2).fill(PDF_COLORS.logoMint);
  doc
    .roundedRect(gx, gy + inner * 0.42, inner * 0.72, barH, barH / 2)
    .fill(PDF_COLORS.logoMint);
  doc
    .roundedRect(gx, gy + inner - barH, inner * 0.48, barH, barH / 2)
    .fill(PDF_COLORS.accentMint);
  doc.circle(gx + inner - barH * 0.6, gy + inner - barH * 0.5, barH * 0.65).fill(PDF_COLORS.paper);
  doc.restore();
}

export function drawBadge(
  doc: PdfDoc,
  label: string,
  x: number,
  y: number,
  tone: PdfTone = 'credit',
  options: { fontSize?: number; padX?: number; padY?: number } = {},
): { width: number; height: number } {
  const text = safePdfText(label).toUpperCase();
  const fontSize = options.fontSize ?? 7;
  const padX = options.padX ?? 6;
  const padY = options.padY ?? 2.8;
  const palette = getTonePalette(tone);

  doc.save();
  doc.font(PDF_FONTS.bold).fontSize(fontSize);
  const textWidth = doc.widthOfString(text);
  const width = textWidth + padX * 2;
  const height = fontSize + padY * 2 + 1;

  doc
    .roundedRect(x, y, width, height, 4)
    .fillAndStroke(palette.bg, palette.border);
  doc.fillColor(palette.accent).text(text, x + padX, y + padY, { lineBreak: false });
  doc.restore();

  return { width, height };
}

export function drawDocumentHeader(doc: PdfDoc, meta: PdfDocumentMeta): void {
  const left = doc.page.margins.left;
  const startY = doc.y;
  const contentWidth = getContentWidth(doc);
  const metaWidth = Math.min(205, contentWidth * 0.36);
  const leftWidth = contentWidth - metaWidth - 18;

  // Brand mark & wordmark row
  drawOwinoMark(doc, left, startY, 26);

  doc
    .font(PDF_FONTS.bold)
    .fontSize(11)
    .fillColor(PDF_COLORS.ink)
    .text('OWINO', left + 34, startY + 2, { lineBreak: false });
  doc
    .font(PDF_FONTS.regular)
    .fontSize(7.2)
    .fillColor(PDF_COLORS.subtle)
    .text('FINANCIAL LEDGER', left + 34, startY + 15, { lineBreak: false });

  let badgeOffsetX = left + 114;
  if (meta.docTypeBadge) {
    drawBadge(doc, meta.docTypeBadge, badgeOffsetX, startY + 5, 'credit', {
      fontSize: 6.4,
      padX: 5.5,
      padY: 2.3,
    });
  }

  // Title & subtitle
  const titleY = startY + 34;
  const titleText = safePdfText(meta.title, { fallback: 'Financial Statement' });
  doc.font(PDF_FONTS.bold).fontSize(16.5).fillColor(PDF_COLORS.ink);
  const titleHeight = doc.heightOfString(titleText, { width: leftWidth, lineGap: 1.5 });
  doc.text(titleText, left, titleY, { width: leftWidth, lineGap: 1.5 });

  let leftBottom = titleY + titleHeight;
  if (meta.subtitle) {
    const subText = safePdfText(meta.subtitle);
    doc.font(PDF_FONTS.regular).fontSize(8.4).fillColor(PDF_COLORS.muted);
    const subHeight = doc.heightOfString(subText, { width: leftWidth, lineGap: 1.5 });
    doc.text(subText, left, leftBottom + 3, { width: leftWidth, lineGap: 1.5 });
    leftBottom += 3 + subHeight;
  }

  // Right-aligned metadata card
  const metaRows: Array<[string, string]> = [
    ['Generated', formatPdfDateTime(meta.generatedAt || new Date())],
  ];
  if (meta.periodLabel) metaRows.push(['Period', safePdfText(meta.periodLabel)]);
  if (meta.scopeLabel) metaRows.push(['Scope', safePdfText(meta.scopeLabel)]);
  if (meta.currency) metaRows.push(['Currency', safePdfText(meta.currency).toUpperCase()]);

  const metaX = left + contentWidth - metaWidth;
  let my = startY;
  for (const [k, v] of metaRows) {
    doc
      .font(PDF_FONTS.bold)
      .fontSize(6.6)
      .fillColor(PDF_COLORS.subtle)
      .text(k.toUpperCase(), metaX, my, { width: 58, lineBreak: false });
    doc.font(PDF_FONTS.regular).fontSize(7.4).fillColor(PDF_COLORS.text);
    const vHeight = doc.heightOfString(v, { width: metaWidth - 62, align: 'right', lineGap: 0.8 });
    doc.text(v, metaX + 62, my - 0.5, { width: metaWidth - 62, align: 'right', lineGap: 0.8 });
    my += Math.max(12.5, vHeight + 3);
  }

  // Bottom accent rule
  const ruleY = Math.max(leftBottom, my) + 10;
  doc.save();
  doc
    .moveTo(left, ruleY)
    .lineTo(left + 72, ruleY)
    .lineWidth(2)
    .strokeColor(PDF_COLORS.brand)
    .stroke();
  doc
    .moveTo(left + 72, ruleY)
    .lineTo(left + contentWidth, ruleY)
    .lineWidth(0.7)
    .strokeColor(PDF_COLORS.border)
    .stroke();
  doc.restore();

  doc.x = left;
  doc.y = ruleY + 14;
}

export function drawSectionHeading(
  doc: PdfDoc,
  title: string,
  subtitle?: string,
  minFollowingSpace = 60,
): void {
  const titleText = safePdfText(title);
  const subText = subtitle ? safePdfText(subtitle) : '';
  const headingHeight = 18 + (subText ? 12 : 0);
  ensureSpace(doc, headingHeight + minFollowingSpace);

  const left = doc.page.margins.left;
  const contentWidth = getContentWidth(doc);
  const y = doc.y;

  // Small emerald accent bar beside section title
  doc.save();
  doc.rect(left, y + 1.5, 3, 11).fill(PDF_COLORS.brand);
  doc.restore();

  doc
    .font(PDF_FONTS.bold)
    .fontSize(10)
    .fillColor(PDF_COLORS.ink)
    .text(titleText, left + 8, y, { width: contentWidth - 8, lineBreak: false });

  let nextY = y + 14;
  if (subText) {
    doc.font(PDF_FONTS.regular).fontSize(7.6).fillColor(PDF_COLORS.subtle);
    const subH = doc.heightOfString(subText, { width: contentWidth - 8 });
    doc.text(subText, left + 8, nextY, { width: contentWidth - 8 });
    nextY += subH + 2;
  }

  doc.save();
  doc
    .moveTo(left, nextY + 2)
    .lineTo(left + contentWidth, nextY + 2)
    .lineWidth(0.5)
    .strokeColor(PDF_COLORS.borderLight)
    .stroke();
  doc.restore();

  doc.x = left;
  doc.y = nextY + 9;
}

export function drawKpiStrip(doc: PdfDoc, items: KpiItem[]): void {
  if (items.length === 0) return;
  const left = doc.page.margins.left;
  const contentWidth = getContentWidth(doc);
  const gap = 8;
  const count = items.length;
  const cardWidth = (contentWidth - gap * (count - 1)) / count;
  const padX = 10;
  const padY = 8;
  const innerWidth = cardWidth - padX * 2;

  // Auto-size height across all cards so the strip is uniform and never splits
  let maxCardHeight = 52;
  for (const item of items) {
    doc.font(PDF_FONTS.bold).fontSize(6.8);
    const labelH = doc.heightOfString(safePdfText(item.label).toUpperCase(), { width: innerWidth });
    doc.font(PDF_FONTS.bold).fontSize(12.2);
    const valH = doc.heightOfString(safePdfText(item.value), { width: innerWidth });
    let subH = 0;
    if (item.sublabel) {
      doc.font(PDF_FONTS.regular).fontSize(7);
      subH = 3 + doc.heightOfString(safePdfText(item.sublabel), { width: innerWidth });
    }
    maxCardHeight = Math.max(maxCardHeight, padY * 2 + labelH + 4 + valH + subH);
  }

  ensureSpace(doc, maxCardHeight + 14);
  const y = doc.y;

  items.forEach((item, idx) => {
    const x = left + idx * (cardWidth + gap);
    const palette = getTonePalette(item.tone);

    doc.save();
    doc
      .roundedRect(x, y, cardWidth, maxCardHeight, 5)
      .fillAndStroke(palette.bg, palette.border);
    // Crisp top accent bar
    doc
      .roundedRect(x + 0.5, y + 0.5, cardWidth - 1, 2.5, 1)
      .fill(palette.accent);
    doc.restore();

    let cy = y + padY + 1;
    doc.font(PDF_FONTS.bold).fontSize(6.7).fillColor(PDF_COLORS.subtle);
    const labelText = safePdfText(item.label).toUpperCase();
    const labelH = doc.heightOfString(labelText, { width: innerWidth });
    doc.text(labelText, x + padX, cy, { width: innerWidth });
    cy += labelH + 3.5;

    doc.font(PDF_FONTS.bold).fontSize(12).fillColor(palette.value);
    const valText = safePdfText(item.value);
    const valH = doc.heightOfString(valText, { width: innerWidth });
    doc.text(valText, x + padX, cy, { width: innerWidth });
    cy += valH + 2.5;

    if (item.sublabel) {
      doc.font(PDF_FONTS.regular).fontSize(6.9).fillColor(PDF_COLORS.muted);
      doc.text(safePdfText(item.sublabel), x + padX, cy, { width: innerWidth });
    }
  });

  doc.x = left;
  doc.y = y + maxCardHeight + 16;
}

export function drawEmptyStateCard(
  doc: PdfDoc,
  title: string,
  message: string,
): void {
  const left = doc.page.margins.left;
  const contentWidth = getContentWidth(doc);
  const height = 56;
  ensureSpace(doc, height + 10);
  const y = doc.y;

  doc.save();
  doc
    .roundedRect(left, y, contentWidth, height, 5)
    .fillAndStroke(PDF_COLORS.surface, PDF_COLORS.border);
  doc.restore();

  doc
    .font(PDF_FONTS.bold)
    .fontSize(9)
    .fillColor(PDF_COLORS.ink)
    .text(safePdfText(title), left + 14, y + 14, { width: contentWidth - 28, align: 'center' });
  doc
    .font(PDF_FONTS.regular)
    .fontSize(7.8)
    .fillColor(PDF_COLORS.muted)
    .text(safePdfText(message), left + 14, y + 29, { width: contentWidth - 28, align: 'center' });

  doc.x = left;
  doc.y = y + height + 14;
}

export function drawPaginatedTable<Row extends Record<string, unknown>>(
  doc: PdfDoc,
  columns: Array<TableColumn<Row>>,
  rows: Row[],
  options: TableOptions<Row> = {},
): void {
  if (rows.length === 0) {
    drawEmptyStateCard(
      doc,
      options.emptyTitle || 'No records for this selection',
      options.emptyMessage || 'Adjust the reporting window or filters to view matching ledger entries.',
    );
    return;
  }

  const left = doc.page.margins.left;
  const contentWidth = getContentWidth(doc);
  const ratioSum = columns.reduce((s, c) => s + c.widthRatio, 0) || 1;
  const colWidths = columns.map((c) => (c.widthRatio / ratioSum) * contentWidth);
  const colXs: number[] = [];
  let runningX = left;
  for (const w of colWidths) {
    colXs.push(runningX);
    runningX += w;
  }

  const fontSize = options.fontSize ?? 7.4;
  const headerFontSize = options.headerFontSize ?? 6.8;
  const padX = 5.5;
  const padY = options.rowPaddingY ?? 4.8;
  const minRowHeight = options.minRowHeight ?? 19;
  const lineGap = 1.3;
  const useZebra = options.zebra ?? true;

  // Compute header row height
  doc.font(PDF_FONTS.bold).fontSize(headerFontSize);
  let headerRowHeight = 22;
  for (let i = 0; i < columns.length; i++) {
    const hText = safePdfText(columns[i].header).toUpperCase();
    const h = doc.heightOfString(hText, {
      width: Math.max(8, colWidths[i] - padX * 2),
      align: columns[i].align || 'left',
      lineGap: 0.8,
    });
    headerRowHeight = Math.max(headerRowHeight, h + padY * 2);
  }

  const measureRow = (row: Row) => {
    let rowHeight = minRowHeight;
    const cells = columns.map((col, i) => {
      const raw = row[col.key];
      const text = safePdfText(col.format ? col.format(raw, row) : raw, {
        multiline: col.multiline ?? false,
        fallback: '—',
      });
      const fontName = col.mono ? PDF_FONTS.mono : col.bold ? PDF_FONTS.bold : PDF_FONTS.regular;
      const cellSize = col.mono ? Math.max(6.4, fontSize - 0.5) : fontSize;
      doc.font(fontName).fontSize(cellSize);
      const textWidth = Math.max(8, colWidths[i] - padX * 2);
      const h = doc.heightOfString(text, {
        width: textWidth,
        align: col.align || 'left',
        lineGap,
      });
      rowHeight = Math.max(rowHeight, h + padY * 2);
      const color = typeof col.color === 'function' ? col.color(row) : col.color;
      return { text, fontName, cellSize, textWidth, color: color || PDF_COLORS.text };
    });
    return { rowHeight, cells };
  };

  const drawHeaderRow = (y: number) => {
    doc.save();
    doc.rect(left, y, contentWidth, headerRowHeight).fill(PDF_COLORS.surface);
    doc
      .moveTo(left, y)
      .lineTo(left + contentWidth, y)
      .lineWidth(0.8)
      .strokeColor(PDF_COLORS.brand)
      .stroke();
    doc
      .moveTo(left, y + headerRowHeight)
      .lineTo(left + contentWidth, y + headerRowHeight)
      .lineWidth(0.8)
      .strokeColor(PDF_COLORS.border)
      .stroke();
    doc.restore();

    doc.font(PDF_FONTS.bold).fontSize(headerFontSize).fillColor(PDF_COLORS.ink);
    for (let i = 0; i < columns.length; i++) {
      const col = columns[i];
      const text = safePdfText(col.header).toUpperCase();
      doc.text(text, colXs[i] + padX, y + padY + 0.5, {
        width: Math.max(8, colWidths[i] - padX * 2),
        align: col.align || 'left',
        lineGap: 0.8,
      });
    }
    return y + headerRowHeight;
  };

  // Prevent orphaned table header at bottom of page
  const firstMeasured = measureRow(rows[0]);
  ensureSpace(doc, headerRowHeight + Math.min(firstMeasured.rowHeight, 120));

  let y = drawHeaderRow(doc.y);
  const maxY = getMaxY(doc);

  // Pre-measure totals row height so we never orphan it alone on a continuation page
  let preTotalsH = 0;
  if (options.totalsRow) {
    preTotalsH = Math.max(minRowHeight + 2, 22);
    doc.font(PDF_FONTS.bold).fontSize(fontSize);
    for (let i = 0; i < columns.length; i++) {
      const text = safePdfText(options.totalsRow[columns[i].key] ?? '');
      if (text) {
        const textWidth = Math.max(8, colWidths[i] - padX * 2);
        preTotalsH = Math.max(
          preTotalsH,
          doc.heightOfString(text, { width: textWidth, align: columns[i].align || 'left', lineGap }) + padY * 2,
        );
      }
    }
  }

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    const measured = rowIndex === 0 ? firstMeasured : measureRow(rows[rowIndex]);
    const isLastRow = rowIndex === rows.length - 1;
    const neededForThisRow = measured.rowHeight + (isLastRow ? preTotalsH : 0);

    if (y + neededForThisRow > maxY && y > doc.page.margins.top + headerRowHeight + 1) {
      doc.addPage();
      y = drawHeaderRow(doc.page.margins.top);
    }

    if (useZebra && rowIndex % 2 === 1) {
      doc.save();
      doc.rect(left, y, contentWidth, measured.rowHeight).fill(PDF_COLORS.zebra);
      doc.restore();
    }

    for (let i = 0; i < columns.length; i++) {
      const cell = measured.cells[i];
      const col = columns[i];
      doc
        .font(cell.fontName)
        .fontSize(cell.cellSize)
        .fillColor(cell.color)
        .text(cell.text, colXs[i] + padX, y + padY, {
          width: cell.textWidth,
          align: col.align || 'left',
          lineGap,
        });
    }

    y += measured.rowHeight;
    doc.save();
    doc
      .moveTo(left, y)
      .lineTo(left + contentWidth, y)
      .lineWidth(0.45)
      .strokeColor(PDF_COLORS.borderLight)
      .stroke();
    doc.restore();
  }

  // Optional totals / summary row
  if (options.totalsRow) {
    let totalsH = Math.max(minRowHeight + 2, 22);
    const totalCells = columns.map((col, i) => {
      const text = safePdfText(options.totalsRow?.[col.key] ?? '');
      const textWidth = Math.max(8, colWidths[i] - padX * 2);
      doc.font(PDF_FONTS.bold).fontSize(fontSize);
      if (text) {
        totalsH = Math.max(
          totalsH,
          doc.heightOfString(text, { width: textWidth, align: col.align || 'left', lineGap }) + padY * 2,
        );
      }
      return { text, textWidth, align: col.align || 'left' };
    });

    if (y + totalsH > maxY && y > doc.page.margins.top + headerRowHeight + 1) {
      doc.addPage();
      y = drawHeaderRow(doc.page.margins.top);
    }

    doc.save();
    doc.rect(left, y, contentWidth, totalsH).fill(PDF_COLORS.brandSoft);
    doc
      .moveTo(left, y)
      .lineTo(left + contentWidth, y)
      .lineWidth(0.9)
      .strokeColor(PDF_COLORS.brand)
      .stroke();
    doc
      .moveTo(left, y + totalsH)
      .lineTo(left + contentWidth, y + totalsH)
      .lineWidth(1.0)
      .strokeColor(PDF_COLORS.brand)
      .stroke();
    doc.restore();

    doc.font(PDF_FONTS.bold).fontSize(fontSize).fillColor(PDF_COLORS.ink);
    for (let i = 0; i < totalCells.length; i++) {
      const c = totalCells[i];
      if (!c.text) continue;
      doc.text(c.text, colXs[i] + padX, y + padY, {
        width: c.textWidth,
        align: c.align,
        lineGap,
      });
    }
    y += totalsH;
  }

  doc.x = left;
  doc.y = y + 14;
}

export function drawHorizontalBarChart(
  doc: PdfDoc,
  title: string,
  items: BarChartItem[],
  options: { subtitle?: string; emptyMessage?: string; maxItems?: number } = {},
): void {
  const displayItems =
    options.maxItems && items.length > options.maxItems
      ? items.slice(0, options.maxItems)
      : items;

  const left = doc.page.margins.left;
  const contentWidth = getContentWidth(doc);
  const rowHeight = 20;
  const headingH = 26 + (options.subtitle ? 11 : 0);
  const boxPadY = 10;

  if (displayItems.length === 0) {
    drawSectionHeading(doc, title, options.subtitle, 48);
    drawEmptyStateCard(doc, 'No data to chart', options.emptyMessage || 'No positive spend entries in this period.');
    return;
  }

  const totalHeight = headingH + displayItems.length * rowHeight + boxPadY * 2;
  if (totalHeight < doc.page.height - doc.page.margins.top - doc.page.margins.bottom) {
    ensureSpace(doc, totalHeight + 10);
  } else {
    ensureSpace(doc, headingH + rowHeight * 2 + 16);
  }

  drawSectionHeading(doc, title, options.subtitle, Math.min(totalHeight, 60));

  const maxVal = Math.max(...displayItems.map((i) => Math.max(0, i.value)), 0);
  const totalVal = displayItems.reduce((s, i) => s + Math.max(0, i.value), 0);

  const labelColW = Math.min(148, contentWidth * 0.28);
  const valueColW = Math.min(130, contentWidth * 0.24);
  const barColW = contentWidth - labelColW - valueColW - 18;
  const barX = left + labelColW + 8;

  for (let idx = 0; idx < displayItems.length; idx++) {
    const item = displayItems[idx];
    ensureSpace(doc, rowHeight + 4);
    const y = doc.y;
    const fillColor = item.color || PDF_CHART_PALETTE[idx % PDF_CHART_PALETTE.length];
    const ratio = maxVal > 0 ? Math.max(0, Math.min(1, item.value / maxVal)) : 0;
    const pct =
      item.percentage !== undefined
        ? item.percentage
        : totalVal > 0
          ? Math.round((Math.max(0, item.value) / totalVal) * 100)
          : 0;

    // Label
    doc
      .font(PDF_FONTS.regular)
      .fontSize(7.6)
      .fillColor(PDF_COLORS.text)
      .text(safePdfText(item.label), left, y + 3, {
        width: labelColW,
        ellipsis: true,
        lineBreak: false,
      });

    // Track & fill bar
    const trackY = y + 4;
    const trackH = 8.5;
    doc.save();
    doc.roundedRect(barX, trackY, barColW, trackH, 4).fill(PDF_COLORS.surface);
    if (ratio > 0) {
      const fillW = Math.max(6, barColW * ratio);
      doc.roundedRect(barX, trackY, Math.min(barColW, fillW), trackH, 4).fill(fillColor);
    }
    doc.restore();

    // Value + % share
    const rightText = item.sublabel
      ? `${safePdfText(item.formattedValue)}  (${item.sublabel})`
      : `${safePdfText(item.formattedValue)}  ·  ${pct}%`;
    doc
      .font(PDF_FONTS.bold)
      .fontSize(7.3)
      .fillColor(PDF_COLORS.ink)
      .text(rightText, barX + barColW + 10, y + 3, {
        width: valueColW,
        align: 'right',
        lineBreak: false,
      });

    doc.y = y + rowHeight;
  }

  doc.x = left;
  doc.y += 10;
}

export function drawProgressCards(doc: PdfDoc, items: ProgressCardItem[]): void {
  if (items.length === 0) return;
  const left = doc.page.margins.left;
  const contentWidth = getContentWidth(doc);
  const gap = 8;
  const cardWidth = (contentWidth - gap) / 2;
  const cardHeight = 58;

  for (let i = 0; i < items.length; i += 2) {
    ensureSpace(doc, cardHeight + 8);
    const rowY = doc.y;

    for (let j = 0; j < 2 && i + j < items.length; j++) {
      const item = items[i + j];
      const x = left + j * (cardWidth + gap);
      const palette = getTonePalette(item.tone);
      const pct = Math.max(0, item.percentage);
      const fillRatio = Math.min(1, pct / 100);

      doc.save();
      doc
        .roundedRect(x, rowY, cardWidth, cardHeight, 5)
        .fillAndStroke(PDF_COLORS.paper, PDF_COLORS.border);
      doc.restore();

      // Label + status badge
      doc
        .font(PDF_FONTS.bold)
        .fontSize(8.4)
        .fillColor(PDF_COLORS.ink)
        .text(safePdfText(item.label), x + 10, rowY + 9, {
          width: cardWidth - 96,
          ellipsis: true,
          lineBreak: false,
        });

      const badgeText = safePdfText(item.statusLabel).toUpperCase();
      doc.font(PDF_FONTS.bold).fontSize(6);
      const badgeW = doc.widthOfString(badgeText) + 10;
      drawBadge(doc, badgeText, x + cardWidth - 10 - badgeW, rowY + 8, item.tone, {
        fontSize: 6,
        padX: 5,
        padY: 2,
      });

      // Spend vs budget line
      doc
        .font(PDF_FONTS.regular)
        .fontSize(7.4)
        .fillColor(PDF_COLORS.muted)
        .text(
          `${safePdfText(item.currentValue)} of ${safePdfText(item.targetValue)}${item.sublabel ? `  ·  ${safePdfText(item.sublabel)}` : ''}`,
          x + 10,
          rowY + 25,
          { width: cardWidth - 56, ellipsis: true, lineBreak: false },
        );
      doc
        .font(PDF_FONTS.bold)
        .fontSize(7.8)
        .fillColor(palette.accent)
        .text(`${pct}%`, x + cardWidth - 46, rowY + 24.5, {
          width: 36,
          align: 'right',
          lineBreak: false,
        });

      // Progress track + fill
      const trackX = x + 10;
      const trackY = rowY + 41;
      const trackW = cardWidth - 20;
      doc.save();
      doc.roundedRect(trackX, trackY, trackW, 7, 3.5).fill(PDF_COLORS.surface);
      if (fillRatio > 0) {
        doc
          .roundedRect(trackX, trackY, Math.max(6, trackW * fillRatio), 7, 3.5)
          .fill(item.tone === 'default' ? PDF_COLORS.brand : palette.accent);
      }
      doc.restore();
    }

    doc.y = rowY + cardHeight + 8;
  }

  doc.x = left;
  doc.y += 6;
}

export function drawNotesBox(doc: PdfDoc, title: string, bullets: string[]): void {
  if (bullets.length === 0) return;
  const left = doc.page.margins.left;
  const contentWidth = getContentWidth(doc);
  const padX = 12;
  const padY = 9;
  const innerW = contentWidth - padX * 2 - 4;

  doc.font(PDF_FONTS.regular).fontSize(7.2);
  let bodyH = 0;
  const safeBullets = bullets.map((b) => safePdfText(b));
  for (const b of safeBullets) {
    bodyH += doc.heightOfString(`•  ${b}`, { width: innerW, lineGap: 1.4 }) + 2.5;
  }
  const boxH = padY * 2 + 13 + bodyH;

  ensureSpace(doc, boxH + 10);
  const y = doc.y;

  doc.save();
  doc
    .roundedRect(left, y, contentWidth, boxH, 4)
    .fillAndStroke(PDF_COLORS.surface, PDF_COLORS.border);
  doc.rect(left, y, 3, boxH).fill(PDF_COLORS.brand);
  doc.restore();

  doc
    .font(PDF_FONTS.bold)
    .fontSize(7.5)
    .fillColor(PDF_COLORS.ink)
    .text(safePdfText(title).toUpperCase(), left + padX + 2, y + padY, {
      width: innerW,
      lineBreak: false,
    });

  let by = y + padY + 13;
  doc.font(PDF_FONTS.regular).fontSize(7.2).fillColor(PDF_COLORS.muted);
  for (const b of safeBullets) {
    const line = `•  ${b}`;
    const h = doc.heightOfString(line, { width: innerW, lineGap: 1.4 });
    doc.text(line, left + padX + 2, by, { width: innerW, lineGap: 1.4 });
    by += h + 2.5;
  }

  doc.x = left;
  doc.y = y + boxH + 12;
}

/**
 * Stamps running headers (pages 2+) and footers (all pages) with margins
 * temporarily zeroed so PDFKit never spawns blank trailing pages, then
 * finalizes and returns the PDF Buffer.
 */
export function finalizePdfBuffer(doc: PdfDoc, meta: PdfDocumentMeta): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    try {
      const range = doc.bufferedPageRange();
      const totalPages = range.count;
      const safeTitle = safePdfText(meta.title, { fallback: 'Financial Statement' });
      const safePeriod = meta.periodLabel ? safePdfText(meta.periodLabel) : '';

      for (let i = 0; i < totalPages; i++) {
        doc.switchToPage(range.start + i);
        const page = doc.page;
        const origTop = page.margins.top;
        const origBottom = page.margins.bottom;
        const left = page.margins.left;
        const contentWidth = page.width - left - page.margins.right;

        // Zero vertical margins during header/footer stamping to prevent auto-page-add
        page.margins.top = 0;
        page.margins.bottom = 0;

        // Running header on continuation pages (page 2+)
        if (i > 0) {
          const headerY = 20;
          doc
            .font(PDF_FONTS.bold)
            .fontSize(7)
            .fillColor(PDF_COLORS.brand)
            .text('OWINO', left, headerY, { lineBreak: false });
          doc
            .font(PDF_FONTS.regular)
            .fontSize(7)
            .fillColor(PDF_COLORS.muted)
            .text(`  ·  ${safeTitle}`, left + 29, headerY, {
              width: contentWidth * 0.62,
              ellipsis: true,
              lineBreak: false,
            });
          if (safePeriod) {
            doc
              .font(PDF_FONTS.regular)
              .fontSize(7)
              .fillColor(PDF_COLORS.subtle)
              .text(safePeriod, left + contentWidth * 0.65, headerY, {
                width: contentWidth * 0.35,
                align: 'right',
                lineBreak: false,
              });
          }
          doc.save();
          doc
            .moveTo(left, headerY + 12)
            .lineTo(left + contentWidth, headerY + 12)
            .lineWidth(0.5)
            .strokeColor(PDF_COLORS.border)
            .stroke();
          doc.restore();
        }

        // Running footer on every page
        const footerLineY = page.height - 34;
        doc.save();
        doc
          .moveTo(left, footerLineY)
          .lineTo(left + contentWidth, footerLineY)
          .lineWidth(0.5)
          .strokeColor(PDF_COLORS.border)
          .stroke();
        doc.restore();

        doc
          .font(PDF_FONTS.regular)
          .fontSize(6.9)
          .fillColor(PDF_COLORS.subtle)
          .text(
            'Generated by Owino Financial Ledger · Confidential',
            left,
            footerLineY + 7,
            { width: contentWidth * 0.72, lineBreak: false },
          );
        doc
          .font(PDF_FONTS.bold)
          .fontSize(6.9)
          .fillColor(PDF_COLORS.muted)
          .text(
            `Page ${i + 1} of ${totalPages}`,
            left + contentWidth * 0.72,
            footerLineY + 7,
            { width: contentWidth * 0.28, align: 'right', lineBreak: false },
          );

        page.margins.top = origTop;
        page.margins.bottom = origBottom;
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}
