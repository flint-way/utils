export interface ClipboardExtractOptions {
  /** 单文件大小上限（字节），默认 20MB */
  maxFileSizeBytes?: number;
  /** 是否仅提取图片类型，默认 false（允许图片和普通文件） */
  imagesOnly?: boolean;
}

export interface ClipboardRejectedFile {
  name: string;
  reason: 'too_large' | 'unsupported_type';
  size: number;
}

export interface ClipboardExtractResult {
  files: File[];
  rejected: ClipboardRejectedFile[];
}

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/bmp': 'bmp',
  'image/avif': 'avif',
  'application/pdf': 'pdf',
  'text/plain': 'txt',
  'text/markdown': 'md',
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function buildPastedFilename(mime: string, index: number): string {
  const now = new Date();
  const stamp =
    `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-` +
    `${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`;
  const ext = MIME_TO_EXT[mime.toLowerCase()] || (mime.startsWith('image/') ? mime.slice(6) : 'bin');
  const suffix = index > 0 ? `-${index + 1}` : '';
  const prefix = mime.startsWith('image/') ? 'pasted-image' : 'pasted-file';
  return `${prefix}-${stamp}${suffix}.${ext}`;
}

function normalizePastedFile(file: File, index: number): File {
  const rawName = (file.name || '').trim();
  const isGenericName = !rawName || /^image\.(png|jpe?g|webp|gif|bmp)$/i.test(rawName);
  if (!isGenericName) return file;
  const nextName = buildPastedFilename(file.type || 'image/png', index);
  return new File([file], nextName, {
    type: file.type || 'image/png',
    lastModified: file.lastModified || Date.now(),
  });
}

/**
 * 判断剪贴板事件中是否包含图片或文件条目。
 */
export function hasClipboardFiles(data: DataTransfer | null | undefined): boolean {
  if (!data) return false;
  if (data.files && data.files.length > 0) return true;
  if (data.items) {
    for (let i = 0; i < data.items.length; i++) {
      if (data.items[i].kind === 'file') return true;
    }
  }
  return false;
}

/**
 * 从浏览器 ClipboardEvent.clipboardData 中提取粘贴的图片或文件。
 * - 自动为无名截图生成带时间戳的文件名（如 pasted-image-20261225-130800.png）
 * - 支持大小上限与类型过滤
 */
export function extractClipboardFiles(
  data: DataTransfer | null | undefined,
  options: ClipboardExtractOptions = {}
): ClipboardExtractResult {
  const maxBytes = options.maxFileSizeBytes ?? 20 * 1024 * 1024;
  const imagesOnly = options.imagesOnly ?? false;
  const files: File[] = [];
  const rejected: ClipboardRejectedFile[] = [];

  if (!data) return { files, rejected };

  const rawFiles: File[] = [];
  if (data.items && data.items.length > 0) {
    for (let i = 0; i < data.items.length; i++) {
      const item = data.items[i];
      if (item.kind !== 'file') continue;
      const f = item.getAsFile();
      if (f) rawFiles.push(f);
    }
  } else if (data.files && data.files.length > 0) {
    for (let i = 0; i < data.files.length; i++) {
      rawFiles.push(data.files[i]);
    }
  }

  rawFiles.forEach((raw, idx) => {
    const file = normalizePastedFile(raw, idx);
    if (imagesOnly && !file.type.toLowerCase().startsWith('image/')) {
      rejected.push({ name: file.name, reason: 'unsupported_type', size: file.size });
      return;
    }
    if (maxBytes > 0 && file.size > maxBytes) {
      rejected.push({ name: file.name, reason: 'too_large', size: file.size });
      return;
    }
    files.push(file);
  });

  return { files, rejected };
}
