'use client';

import type { InvoiceConfig } from './config';
import { PAPER_MM } from './config';

const PIXEL_RATIO = 2;

async function renderPng(node: HTMLElement) {
  const { toPng } = await import('html-to-image');
  // Render twice: the first pass warms up fonts/images that the second pass then inlines reliably.
  await toPng(node, { pixelRatio: 1, backgroundColor: '#ffffff', cacheBust: true }).catch(() => undefined);
  return toPng(node, { pixelRatio: PIXEL_RATIO, backgroundColor: '#ffffff', cacheBust: true });
}

function save(href: string, filename: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export async function downloadInvoicePng(node: HTMLElement, filename: string) {
  const dataUrl = await renderPng(node);
  save(dataUrl, `${filename}.png`);
}

/** Builds a PDF at the configured paper size; tall invoices continue onto extra pages. */
export async function downloadInvoicePdf(node: HTMLElement, filename: string, cfg: InvoiceConfig) {
  const [{ jsPDF }, dataUrl] = await Promise.all([import('jspdf'), renderPng(node)]);
  const img = await loadImage(dataUrl);
  const paper = PAPER_MM[cfg.paperSize];
  const pdf = new jsPDF({ unit: 'mm', format: [paper.w, paper.h], orientation: 'portrait', compress: true });
  const imgHeightMm = (img.height / img.width) * paper.w;

  let offset = 0;
  let page = 0;
  while (offset < imgHeightMm - 0.5) {
    if (page > 0) pdf.addPage([paper.w, paper.h], 'portrait');
    pdf.addImage(dataUrl, 'PNG', 0, -offset, paper.w, imgHeightMm, undefined, 'FAST');
    offset += paper.h;
    page += 1;
  }
  pdf.setProperties({ title: filename });
  pdf.save(`${filename}.pdf`);
}
