export type ArtifactKind = 'code' | 'markdown' | 'mermaid' | 'table' | 'html' | 'svg';

export interface ExtractedArtifact {
  id: string;
  kind: ArtifactKind;
  lang: string;
  title: string;
  content: string;
  previewable: boolean;
}

/**
 * 将 Markdown GFM 表格转换为 RFC 4180 兼容 CSV 文本。
 */
export function parseMarkdownTableToCSV(mdTable: string): string {
  const lines = mdTable
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('|'));
  const rows: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (i === 1 && /^\|[\s:|-]+\|?$/.test(lines[i])) continue;
    const cells = lines[i]
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((c) => {
        const v = c.trim().replace(/"/g, '""');
        return /[",\n]/.test(v) ? `"${v}"` : v;
      });
    rows.push(cells.join(','));
  }
  return rows.join('\n');
}

/**
 * 从 Markdown 正文中提取结构化 GFM 表格（自动跳过代码块中的管道符）。
 */
export function extractMarkdownTables(turnId: string, text: string): ExtractedArtifact[] {
  const stripped = text.replace(/```[\s\S]*?```/g, '');
  const lines = stripped.split('\n');
  const results: ExtractedArtifact[] = [];
  let idx = 0;

  let i = 0;
  while (i < lines.length - 1) {
    const line = lines[i].trim();
    const next = lines[i + 1].trim();
    const isHeader = line.startsWith('|') && line.includes('|');
    const isSep = /^\|?[\s:]*-{3,}[\s:]*(?:\|[\s:]*-{3,}[\s:]*)+\|?$/.test(next);
    if (isHeader && isSep) {
      const block = [line, next];
      let j = i + 2;
      while (j < lines.length && lines[j].trim().startsWith('|')) {
        block.push(lines[j].trim());
        j++;
      }
      if (block.length >= 3) {
        idx += 1;
        const firstCols = line
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 3)
          .join(' / ');
        results.push({
          id: `${turnId}_table_${idx}`,
          kind: 'table',
          lang: 'csv',
          title: `表格 #${idx}${firstCols ? ` · ${firstCols}` : ''}`,
          content: block.join('\n'),
          previewable: true,
        });
      }
      i = j;
      continue;
    }
    i++;
  }
  return results;
}

/**
 * 从助手回复 Markdown 中提取代码块、Markdown 文档、Mermaid 图表、HTML/SVG 与 GFM 表格。
 */
export function extractArtifactsFromContent(turnId: string, text: string): ExtractedArtifact[] {
  const results: ExtractedArtifact[] = [];
  const regex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = regex.exec(text)) !== null) {
    const lang = (match[1] || 'text').toLowerCase();
    const content = (match[2] || '').trim();
    if (!content) continue;
    idx += 1;

    let kind: ArtifactKind = 'code';
    let previewable = false;
    if (lang === 'html' || lang === 'htm') {
      kind = 'html';
      previewable = true;
    } else if (lang === 'svg') {
      kind = 'svg';
      previewable = true;
    } else if (lang === 'mermaid') {
      kind = 'mermaid';
      previewable = true;
    } else if (lang === 'md' || lang === 'markdown') {
      kind = 'markdown';
      previewable = true;
    }

    const firstLine = content.split('\n')[0]?.slice(0, 32) || '';
    const label =
      kind === 'mermaid'
        ? 'Mermaid 图表'
        : kind === 'markdown'
        ? 'Markdown 文档'
        : lang.toUpperCase();

    results.push({
      id: `${turnId}_code_${idx}`,
      kind,
      lang,
      title: `${label} #${idx}${firstLine ? ` · ${firstLine}` : ''}`,
      content,
      previewable,
    });
  }

  results.push(...extractMarkdownTables(turnId, text));
  return results;
}
