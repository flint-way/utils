# `@flint-way/utils`

[中文文档](./README.zh-CN.md)

Shared, zero-dependency browser and UI utility primitives for **`flint-way/web`** and **`flint-way/app`**.

## Positioning

`@flint-way/utils` holds pure TypeScript frontend helpers that are identical across the Web Q&A space and the Wails desktop assistant, avoiding duplicated browser event handling and parsing logic between repositories while keeping zero framework (React/Vue) or backend coupling.

## Modules

| Module | Exports | Purpose |
| :--- | :--- | :--- |
| `src/clipboard.ts` | `hasClipboardFiles`, `extractClipboardFiles` | Extract pasted screenshots/images/files from `ClipboardEvent`, auto-name unnamed screenshots (`pasted-image-YYYYMMDD-HHmmss.png`), and enforce size/type limits. |
| `src/dragdrop.ts` | `createWindowFileDropListener` | Global `dragenter` / `dragleave` / `dragover` / `drop` listener with nested-element depth tracking to prevent overlay flicker. |
| `src/attachment.ts` | `DEFAULT_ATTACHMENT_ACCEPT`, `isImageAttachment`, `classifyAttachmentKind`, `formatFileSize` | Multimodal attachment classification, thumbnail detection, file-size formatting, and shared `<input accept>` list. |
| `src/export.ts` | `sanitizeFilename`, `downloadTextFile`, `copyTextToClipboard` | Safe browser Blob downloads (Markdown, CSV, code) and clipboard writes. |
| `src/artifact.ts` | `extractArtifactsFromContent`, `extractMarkdownTables`, `parseMarkdownTableToCSV` | Extract code blocks, Markdown docs, Mermaid diagrams, HTML/SVG, and GFM tables from assistant replies, plus CSV conversion. |

## Usage

### Local Multi-Repo Development

Add `@flint-way/utils` in `web/frontend/package.json` or `app/frontend/package.json`:

```json
{
  "dependencies": {
    "@flint-way/utils": "file:../../utils"
  }
}
```

### Example: Paste Images in a Composer Textarea

```tsx
import { extractClipboardFiles, isImageAttachment } from '@flint-way/utils';

<textarea
  onPaste={(e) => {
    const { files, rejected } = extractClipboardFiles(e.clipboardData, {
      maxFileSizeBytes: 20 * 1024 * 1024,
    });
    if (files.length > 0) {
      e.preventDefault();
      void uploadFiles(files);
    }
    if (rejected.length > 0) {
      toast.error(`Skipped ${rejected.length} oversized or unsupported file(s)`);
    }
  }}
/>
```

### Example: Global File Drag & Drop

```tsx
import { createWindowFileDropListener } from '@flint-way/utils';

useEffect(() => {
  return createWindowFileDropListener({
    onActiveChange: setActive,
    onDropFiles: (files) => void uploadFiles(files),
  });
}, [uploadFiles]);
```

## Publishing / CI Note

- Local development uses `file:../../utils` (with Vite alias resolving directly to `src/index.ts`, requiring no build step).
- For standalone Docker builds (where the build context is scoped to `web/` alone), publish `@flint-way/utils` as a Git tag dependency or npm package so `npm ci` resolves it inside the container.

## Scripts

```bash
npm run typecheck   # Run TypeScript strict type checking
npm run build       # Emit dist/ and .d.ts declarations
```
