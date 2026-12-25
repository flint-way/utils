export type SharedAttachmentKind = 'image' | 'document' | 'text' | 'binary';

export interface AttachmentLike {
  url?: string;
  name?: string;
  mime?: string;
  kind?: SharedAttachmentKind | string;
  size_bytes?: number;
}

/**
 * Web 与 App 通用的多模态附件上传 accept 清单。
 */
export const DEFAULT_ATTACHMENT_ACCEPT =
  'image/*,.pdf,.md,.markdown,.txt,.json,.csv,.yaml,.yml,.xml';

/**
 * 判断附件是否为可内联缩略图预览的图片。
 */
export function isImageAttachment(att: AttachmentLike | null | undefined): boolean {
  if (!att) return false;
  if (att.kind === 'image') return true;
  if (att.mime && att.mime.toLowerCase().startsWith('image/')) return true;
  if (att.url && att.url.startsWith('data:image/')) return true;
  return /\.(png|jpe?g|webp|gif|bmp|svg|avif)$/i.test(att.name || '');
}

/**
 * 根据文件名与 MIME 分类附件类型。
 */
export function classifyAttachmentKind(name: string, mime = ''): SharedAttachmentKind {
  const lowMime = mime.toLowerCase();
  const lowName = name.toLowerCase();
  if (lowMime.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|svg|avif)$/.test(lowName)) {
    return 'image';
  }
  if (lowMime === 'application/pdf' || lowName.endsWith('.pdf')) {
    return 'document';
  }
  if (
    lowMime.startsWith('text/') ||
    /\.(md|markdown|txt|json|csv|tsv|yaml|yml|xml|log|ini|toml|sql|go|py|js|ts|tsx|jsx|css|html)$/.test(
      lowName
    )
  ) {
    return 'text';
  }
  return 'binary';
}

/**
 * 将字节数格式化为人类可读体积（如 12.4 KB / 1.8 MB）。
 */
export function formatFileSize(bytes: number | undefined): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
