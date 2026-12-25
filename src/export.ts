import type { AttachmentLike } from './attachment';
import { isImageAttachment } from './attachment';

export interface ExportableMessage {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  reasoning?: string;
  attachments?: AttachmentLike[];
}

export interface SessionExportOptions {
  /** 是否包含模型思考过程（默认 true） */
  includeReasoning?: boolean;
  /** 是否在导出内容中保留图片（默认 true；关闭时仅保留文件名） */
  includeImages?: boolean;
  /** 可选模型名，显示在分享页顶部元信息中 */
  model?: string;
  /** 导出时间文本，默认当前本地时间 */
  exportedAt?: string;
}

/**
 * 清洗导出文件名中的非法路径字符。
 */
export function sanitizeFilename(name: string, fallback = 'flintway-export'): string {
  const cleaned = (name || '')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, ' ');
  return cleaned || fallback;
}

/**
 * 在浏览器中触发文本内容下载（Markdown / HTML / CSV / 代码等）。
 */
export function downloadTextFile(
  content: string,
  filename: string,
  mimeType = 'text/plain;charset=utf-8'
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * 将纯文本写入系统剪贴板。
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * 纯前端将会话消息列表格式化为 Markdown（支持按需隐藏思考过程与图片）。
 */
export function buildSessionMarkdown(
  title: string,
  messages: ExportableMessage[],
  options: SessionExportOptions = {}
): string {
  const includeReasoning = options.includeReasoning !== false;
  const includeImages = options.includeImages !== false;
  const exportedAt = options.exportedAt || new Date().toLocaleString();
  const safeTitle = (title || 'Flintway 会话记录').trim();

  const lines: string[] = [`# ${safeTitle}`, ''];
  const metaParts = [`导出时间：${exportedAt}`];
  if (options.model) metaParts.push(`模型：${options.model}`);
  lines.push(`> ${metaParts.join(' · ')}`, '');

  for (const m of messages) {
    if (m.role !== 'user' && m.role !== 'assistant') continue;

    if (m.role === 'user') {
      lines.push('## 用户', '');
      const atts = m.attachments || [];
      if (atts.length > 0) {
        for (const att of atts) {
          const name = att.name || '附件';
          if (includeImages && isImageAttachment(att) && att.url) {
            lines.push(`![${name}](${att.url})`, '');
          } else {
            lines.push(`_附件：\`${name}\`_`, '');
          }
        }
      }
      if (m.content?.trim()) {
        lines.push(m.content.trim(), '');
      }
      continue;
    }

    lines.push('## Flintway', '');
    if (includeReasoning && m.reasoning?.trim()) {
      lines.push('<details><summary>思考过程</summary>', '', m.reasoning.trim(), '', '</details>', '');
    }
    if (m.content?.trim()) {
      lines.push(m.content.trim(), '');
    }
  }

  return lines.join('\n');
}

function escapeHTML(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderInlineMarkdown(text: string): string {
  let out = escapeHTML(text);
  // 行内代码
  out = out.replace(/`([^`\n]+)`/g, '<code>$1</code>');
  // 粗体与斜体
  out = out.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  // 链接（仅放行 http/https/mailto）
  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  return out;
}

function renderSimpleMarkdownToHTML(md: string): string {
  const normalized = (md || '').replace(/\r\n/g, '\n');
  const segments: string[] = [];
  const fenceRegex = /```([\w-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const pushProse = (chunk: string) => {
    const blocks = chunk.split(/\n{2,}/);
    for (const rawBlock of blocks) {
      const block = rawBlock.trim();
      if (!block) continue;

      const heading = block.match(/^(#{1,4})\s+(.+)$/);
      if (heading) {
        const level = heading[1].length;
        segments.push(`<h${level}>${renderInlineMarkdown(heading[2])}</h${level}>`);
        continue;
      }

      const lines = block.split('\n');
      if (lines.every((l) => /^\s*[-*+]\s+/.test(l))) {
        const items = lines
          .map((l) => `<li>${renderInlineMarkdown(l.replace(/^\s*[-*+]\s+/, ''))}</li>`)
          .join('');
        segments.push(`<ul>${items}</ul>`);
        continue;
      }

      if (lines.every((l) => /^\s*\d+\.\s+/.test(l))) {
        const items = lines
          .map((l) => `<li>${renderInlineMarkdown(l.replace(/^\s*\d+\.\s+/, ''))}</li>`)
          .join('');
        segments.push(`<ol>${items}</ol>`);
        continue;
      }

      if (lines.every((l) => /^\s*>\s?/.test(l))) {
        const inner = lines.map((l) => renderInlineMarkdown(l.replace(/^\s*>\s?/, ''))).join('<br/>');
        segments.push(`<blockquote>${inner}</blockquote>`);
        continue;
      }

      segments.push(`<p>${lines.map(renderInlineMarkdown).join('<br/>')}</p>`);
    }
  };

  while ((match = fenceRegex.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      pushProse(normalized.slice(lastIndex, match.index));
    }
    const lang = escapeHTML(match[1] || 'text');
    const code = escapeHTML(match[2].replace(/\n$/, ''));
    segments.push(
      `<div class="code-wrap"><div class="code-head"><span>${lang}</span><button type="button" class="copy-btn" onclick="copyCode(this)">复制</button></div><pre><code>${code}</code></pre></div>`
    );
    lastIndex = fenceRegex.lastIndex;
  }
  if (lastIndex < normalized.length) {
    pushProse(normalized.slice(lastIndex));
  }

  return segments.join('\n');
}

/**
 * 纯前端生成自包含、零外部依赖的单文件 HTML 分享页，发给他人双击即可在浏览器查看。
 */
export function buildStandaloneShareHTML(
  title: string,
  messages: ExportableMessage[],
  options: SessionExportOptions = {}
): string {
  const includeReasoning = options.includeReasoning !== false;
  const includeImages = options.includeImages !== false;
  const exportedAt = options.exportedAt || new Date().toLocaleString();
  const safeTitle = escapeHTML((title || 'Flintway 会话分享').trim());
  const modelBadge = options.model ? `<span class="badge">${escapeHTML(options.model)}</span>` : '';

  const messageHTML = messages
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .map((m) => {
      if (m.role === 'user') {
        const attHTML = (m.attachments || [])
          .map((att) => {
            const name = escapeHTML(att.name || '附件');
            if (includeImages && isImageAttachment(att) && att.url) {
              return `<figure class="att-img"><img src="${escapeHTML(att.url)}" alt="${name}" /><figcaption>${name}</figcaption></figure>`;
            }
            return `<span class="att-chip">📎 ${name}</span>`;
          })
          .join('');
        return `<article class="msg msg-user">
  <div class="role">用户</div>
  ${attHTML ? `<div class="atts">${attHTML}</div>` : ''}
  <div class="body">${renderSimpleMarkdownToHTML(m.content || '')}</div>
</article>`;
      }

      const reasoningHTML =
        includeReasoning && m.reasoning?.trim()
          ? `<details class="reasoning"><summary>思考过程</summary><div class="reasoning-body">${escapeHTML(m.reasoning.trim())}</div></details>`
          : '';
      return `<article class="msg msg-assistant">
  <div class="role">Flintway</div>
  ${reasoningHTML}
  <div class="body">${renderSimpleMarkdownToHTML(m.content || '')}</div>
</article>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="zh-CN" data-theme="dark">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${safeTitle} — Flintway</title>
<style>
  :root {
    --bg: #0f1117;
    --surface: #171a23;
    --elevated: #1f2430;
    --border: rgba(255,255,255,0.1);
    --text: #e6e8ef;
    --muted: #939bb0;
    --accent: #6366f1;
    --code-bg: #0b0d12;
  }
  [data-theme="light"] {
    --bg: #f6f7fb;
    --surface: #ffffff;
    --elevated: #f1f3f9;
    --border: rgba(15,23,42,0.1);
    --text: #111827;
    --muted: #64748b;
    --accent: #4f46e5;
    --code-bg: #f3f4f6;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: var(--bg);
    color: var(--text);
    font: 14px/1.65 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif;
  }
  header {
    position: sticky;
    top: 0;
    z-index: 10;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 20px;
    border-bottom: 1px solid var(--border);
    background: var(--surface);
  }
  .head-title { font-weight: 600; font-size: 15px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .head-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; color: var(--muted); font-size: 12px; }
  .badge {
    padding: 2px 8px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--elevated);
    font-size: 11px;
  }
  .theme-btn {
    border: 1px solid var(--border);
    background: var(--elevated);
    color: var(--text);
    border-radius: 6px;
    padding: 4px 10px;
    font-size: 12px;
    cursor: pointer;
  }
  main { max-width: 820px; margin: 24px auto 48px; padding: 0 16px; display: flex; flex-direction: column; gap: 16px; }
  .msg {
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 14px 16px;
    background: var(--surface);
  }
  .msg-user { background: var(--elevated); }
  .role { font-size: 11px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: var(--accent); margin-bottom: 6px; }
  .body p { margin: 0 0 10px; }
  .body p:last-child { margin-bottom: 0; }
  .body h1, .body h2, .body h3, .body h4 { margin: 14px 0 8px; line-height: 1.35; }
  .body ul, .body ol { margin: 8px 0; padding-left: 20px; }
  .body blockquote { margin: 10px 0; padding: 6px 12px; border-left: 3px solid var(--accent); color: var(--muted); background: var(--elevated); border-radius: 4px; }
  .body code { padding: 1px 5px; border-radius: 4px; background: var(--code-bg); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12.5px; }
  .body a { color: var(--accent); text-decoration: none; }
  .body a:hover { text-decoration: underline; }
  .code-wrap { margin: 10px 0; border: 1px solid var(--border); border-radius: 8px; overflow: hidden; background: var(--code-bg); }
  .code-head { display: flex; justify-content: space-between; align-items: center; padding: 4px 10px; border-bottom: 1px solid var(--border); font-size: 11px; color: var(--muted); }
  .copy-btn { border: 1px solid var(--border); background: transparent; color: var(--muted); border-radius: 4px; padding: 2px 8px; font-size: 11px; cursor: pointer; }
  .copy-btn:hover { color: var(--text); }
  .code-wrap pre { margin: 0; padding: 12px; overflow-x: auto; }
  .code-wrap pre code { padding: 0; background: transparent; }
  .reasoning { margin-bottom: 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--elevated); padding: 6px 10px; font-size: 12.5px; color: var(--muted); }
  .reasoning summary { cursor: pointer; font-weight: 500; }
  .reasoning-body { margin-top: 8px; white-space: pre-wrap; }
  .atts { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
  .att-chip { display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 6px; border: 1px solid var(--border); background: var(--surface); font-size: 12px; color: var(--muted); }
  .att-img { margin: 0; max-width: 280px; }
  .att-img img { max-width: 100%; border-radius: 8px; border: 1px solid var(--border); display: block; }
  .att-img figcaption { font-size: 11px; color: var(--muted); margin-top: 4px; word-break: break-all; }
  footer { text-align: center; color: var(--muted); font-size: 12px; padding: 16px; }
  @media print {
    header { position: static; }
    .theme-btn, .copy-btn { display: none; }
  }
</style>
</head>
<body>
<header>
  <div>
    <div class="head-title">${safeTitle}</div>
    <div class="head-meta">
      <span>导出时间：${escapeHTML(exportedAt)}</span>
      ${modelBadge}
    </div>
  </div>
  <button type="button" class="theme-btn" onclick="toggleTheme()">切换主题</button>
</header>
<main>
${messageHTML || '<div class="msg">当前会话暂无消息内容。</div>'}
</main>
<footer>由 Flintway 生成的独立离线分享页 · 无需后端即可查看</footer>
<script>
function toggleTheme() {
  var root = document.documentElement;
  root.setAttribute('data-theme', root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
}
function copyCode(btn) {
  var code = btn.closest('.code-wrap').querySelector('pre code').innerText;
  if (navigator.clipboard) {
    navigator.clipboard.writeText(code).then(function() {
      var prev = btn.innerText;
      btn.innerText = '已复制';
      setTimeout(function() { btn.innerText = prev; }, 1500);
    });
  }
}
</script>
</body>
</html>`;
}
