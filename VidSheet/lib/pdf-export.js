// VidSheet - PDF Export
// Exports all generated sections as a single PDF with colors and attribution

function exportAllGeneratedToPDF(videoTitle, channelName, channelUrl) {
  const sections = document.querySelectorAll('#generated-content .gen-section');
  if (sections.length === 0) { alert('No content to export yet.'); return; }
  if (typeof window.jspdf === 'undefined') { alert('PDF library not loaded.'); return; }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF('p', 'mm', 'a4');
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  const m = 15;
  const mw = pw - m * 2;
  let y = m;

  // === Cover Header ===
  // Blue accent bar
  doc.setFillColor(26, 115, 232);
  doc.rect(0, 0, pw, 3, 'F');

  doc.setFontSize(20); doc.setFont('helvetica', 'bold'); doc.setTextColor(26, 115, 232);
  doc.text('Study Materials', m, y + 3); y += 12;

  doc.setFontSize(11); doc.setFont('helvetica', 'normal'); doc.setTextColor(50, 50, 50);
  const titleLines = doc.splitTextToSize(videoTitle, mw);
  doc.text(titleLines, m, y); y += titleLines.length * 5 + 2;

  if (channelName) {
    doc.setFontSize(9); doc.setTextColor(100, 100, 100);
    doc.text('Channel: ' + channelName, m, y); y += 4;
    if (channelUrl) { doc.setFontSize(7); doc.text(channelUrl, m, y); y += 4; }
  }

  doc.setFontSize(8); doc.setTextColor(100, 100, 100);
  doc.text('Generated: ' + new Date().toLocaleDateString(), m, y); y += 3;
  doc.setFontSize(7); doc.setFont('helvetica', 'italic');
  doc.text('Generated from auto-captions for personal study. All original content belongs to the video creator.', m, y);
  y += 6;

  doc.setDrawColor(26, 115, 232); doc.setLineWidth(0.5);
  doc.line(m, y, pw - m, y); y += 8;

  // === Render Sections ===
  sections.forEach((section, idx) => {
    const headerEl = section.querySelector('.gen-section-header');
    const bodyEl = section.querySelector('.gen-section-body');

    // Separator between sections
    if (idx > 0) {
      if (y > ph - 40) { doc.addPage(); y = m; addPageAccent(doc, pw); }
      y += 4;
      doc.setDrawColor(200, 200, 200); doc.setLineWidth(0.3);
      doc.line(m, y, pw - m, y); y += 6;
    }

    // Section title with blue background
    if (y > ph - 30) { doc.addPage(); y = m; addPageAccent(doc, pw); }
    doc.setFillColor(232, 240, 254);
    doc.rect(m, y - 4, mw, 10, 'F');
    doc.setFontSize(12); doc.setFont('helvetica', 'bold'); doc.setTextColor(26, 115, 232);
    doc.text(headerEl?.textContent || '', m + 3, y + 2);
    y += 10;

    if (bodyEl) {
      y = renderElements(doc, bodyEl, m, y, mw, pw, ph);
    }
  });

  // === Footers ===
  const tp = doc.internal.getNumberOfPages();
  for (let i = 1; i <= tp; i++) {
    doc.setPage(i);
    // Bottom accent bar
    doc.setFillColor(26, 115, 232);
    doc.rect(0, ph - 3, pw, 3, 'F');
    // Footer text
    doc.setFontSize(7); doc.setFont('helvetica', 'normal'); doc.setTextColor(100, 100, 100);
    const footer = channelName ? `"${trunc(videoTitle, 50)}" by ${channelName}` : `"${trunc(videoTitle, 70)}"`;
    doc.text(footer, m, ph - 6);
    doc.text(`Page ${i} / ${tp}`, pw - m - 18, ph - 6);
  }

  const safeName = videoTitle.replace(/[^a-zA-Z0-9 ]/g, '').replace(/\s+/g, '_').substring(0, 50);
  doc.save(`study_materials_${safeName}.pdf`);
}

function addPageAccent(doc, pw) {
  doc.setFillColor(26, 115, 232);
  doc.rect(0, 0, pw, 1.5, 'F');
}

function renderElements(doc, el, m, y, mw, pw, ph) {
  const nodes = el.querySelectorAll('h1, h2, h3, p, li, table, pre, blockquote');
  const seen = new Set();

  for (const node of nodes) {
    if (node.closest('table') && node.tagName !== 'TABLE') continue;
    // Skip duplicate content (code blocks that appear both as <li> and <pre>)
    const txt = node.textContent.trim().substring(0, 100);
    if (node.tagName === 'PRE' && seen.has(txt)) continue;
    if (node.tagName !== 'TABLE') seen.add(txt);

    if (y > ph - 20) { doc.addPage(); y = m; addPageAccent(doc, pw); }

    const tag = node.tagName.toLowerCase();

    if (tag === 'h1') {
      y += 3;
      doc.setFontSize(14); doc.setFont('helvetica', 'bold'); doc.setTextColor(26, 115, 232);
      const lines = doc.splitTextToSize(node.textContent.trim(), mw);
      doc.text(lines, m, y); y += lines.length * 6 + 2;

    } else if (tag === 'h2') {
      y += 2;
      doc.setFontSize(12); doc.setFont('helvetica', 'bold'); doc.setTextColor(51, 103, 145);
      const lines = doc.splitTextToSize(node.textContent.trim(), mw);
      doc.text(lines, m, y); y += lines.length * 5.5 + 2;

    } else if (tag === 'h3') {
      y += 2;
      doc.setFontSize(10); doc.setFont('helvetica', 'bold'); doc.setTextColor(60, 64, 67);
      const lines = doc.splitTextToSize(node.textContent.trim(), mw);
      doc.text(lines, m, y); y += lines.length * 4.5 + 1;

    } else if (tag === 'p' || tag === 'blockquote') {
      doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(30, 30, 30);
      const lines = doc.splitTextToSize(node.textContent.trim(), mw);
      for (const line of lines) {
        if (y > ph - 15) { doc.addPage(); y = m; addPageAccent(doc, pw); }
        doc.text(line, m, y); y += 4;
      }
      y += 1.5;

    } else if (tag === 'li') {
      if (node.closest('table')) continue;
      doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(30, 30, 30);
      const lines = doc.splitTextToSize('- ' + node.textContent.trim(), mw - 5);
      for (const line of lines) {
        if (y > ph - 15) { doc.addPage(); y = m; addPageAccent(doc, pw); }
        doc.text(line, m + 3, y); y += 4;
      }
      y += 0.5;

    } else if (tag === 'table') {
      y = renderTable(doc, node, m, y, mw, ph, pw); y += 3;

    } else if (tag === 'pre') {
      doc.setFontSize(7.5); doc.setFont('courier', 'normal'); doc.setTextColor(30, 30, 30);
      const text = node.textContent.trim();
      const lines = doc.splitTextToSize(text, mw - 10);
      const bh = lines.length * 3.2 + 6;
      if (y + bh > ph - 15) { doc.addPage(); y = m; addPageAccent(doc, pw); }
      doc.setFillColor(245, 245, 245);
      doc.setDrawColor(220, 220, 220); doc.setLineWidth(0.2);
      doc.roundedRect(m, y - 1, mw, bh, 2, 2, 'FD');
      for (const line of lines) { doc.text(line, m + 5, y + 3); y += 3.2; }
      y += 5;
    }
  }
  return y;
}

function renderTable(doc, tableEl, m, y, mw, ph, pw) {
  const rows = tableEl.querySelectorAll('tr');
  if (rows.length === 0) return y;
  const colCount = rows[0].querySelectorAll('th, td').length;
  if (colCount === 0) return y;
  const colW = mw / colCount;
  const pad = 2;
  doc.setFontSize(7.5);

  for (let r = 0; r < rows.length; r++) {
    const cells = rows[r].querySelectorAll('th, td');
    const isHdr = rows[r].querySelector('th') !== null;
    let maxL = 1;
    const cellTexts = [];
    for (let c = 0; c < cells.length; c++) {
      const lines = doc.splitTextToSize(cells[c].textContent.trim(), colW - pad * 2);
      cellTexts.push(lines);
      maxL = Math.max(maxL, lines.length);
    }
    const rh = maxL * 3.2 + pad * 2;
    if (y + rh > ph - 15) { doc.addPage(); y = m; addPageAccent(doc, pw); }

    for (let c = 0; c < cells.length; c++) {
      const x = m + c * colW;
      // Cell background
      if (isHdr) {
        doc.setFillColor(26, 115, 232);
        doc.rect(x, y, colW, rh, 'F');
      } else if (r % 2 === 0) {
        doc.setFillColor(245, 248, 255);
        doc.rect(x, y, colW, rh, 'F');
      } else {
        doc.setFillColor(255, 255, 255);
        doc.rect(x, y, colW, rh, 'F');
      }
      // Cell border
      doc.setDrawColor(200, 210, 230); doc.setLineWidth(0.15);
      doc.rect(x, y, colW, rh, 'S');
      // Cell text
      doc.setFont('helvetica', isHdr ? 'bold' : 'normal');
      doc.setTextColor(isHdr ? 255 : 30, isHdr ? 255 : 30, isHdr ? 255 : 30);
      const lines = cellTexts[c] || [''];
      for (let l = 0; l < lines.length; l++) {
        doc.text(lines[l], x + pad, y + pad + 2.5 + l * 3.2);
      }
    }
    y += rh;
  }
  return y;
}

function trunc(t, n) { return t.length <= n ? t : t.substring(0, n - 3) + '...'; }
