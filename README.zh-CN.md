# `@flint-way/utils`

[English](./README.md)

面向 **`flint-way/web`** 与 **`flint-way/app`** 的共享前端基础工具库（纯 TypeScript、零框架依赖）。

## 仓库定位

`@flint-way/utils` 用于沉淀 Web 端与桌面端（Wails）前端完全一致的纯浏览器工具能力，避免剪贴板粘贴图片、全局文件拖拽、附件分类与 Artifact 提取等逻辑在多个仓库中重复维护。

## 模块清单

| 模块 | 核心导出 | 职责 |
| :--- | :--- | :--- |
| `src/clipboard.ts` | `hasClipboardFiles`、`extractClipboardFiles` | 从 `ClipboardEvent` 提取粘贴的截图/图片/文件，自动为无名截图生成时间戳文件名（`pasted-image-YYYYMMDD-HHmmss.png`），并支持体积与类型校验 |
| `src/dragdrop.ts` | `createWindowFileDropListener` | 全局窗口文件拖拽监听封装，内置嵌套子节点深度计数，防止拖拽遮罩闪烁 |
| `src/attachment.ts` | `DEFAULT_ATTACHMENT_ACCEPT`、`isImageAttachment`、`classifyAttachmentKind`、`formatFileSize` | 多模态附件分类（图片 / PDF / 文本 / 二进制）、缩略图判定、文件体积格式化与统一 `accept` 清单 |
| `src/export.ts` | `sanitizeFilename`、`downloadTextFile`、`copyTextToClipboard` | 安全文件名清洗、浏览器 Blob 下载（Markdown / CSV / 代码）与剪贴板写入 |
| `src/artifact.ts` | `extractArtifactsFromContent`、`extractMarkdownTables`、`parseMarkdownTableToCSV` | 从助手 Markdown 回复提取代码块、Markdown 文档、Mermaid 图表、HTML/SVG 与 GFM 表格并支持转 CSV |

## 使用方式

### 本地多仓联调

在 `web/frontend/package.json` 与 `app/frontend/package.json` 中引入：

```json
{
  "dependencies": {
    "@flint-way/utils": "file:../../utils"
  }
}
```

Vite 与 TypeScript 已配置路径别名指向 `../../utils/src/index.ts`，本地修改 `utils` 代码无需手动编译即可实时生效。

### 示例：输入框 `Ctrl+V` 粘贴图片/文件

```tsx
import { extractClipboardFiles } from '@flint-way/utils';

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
      toast.error(`有 ${rejected.length} 个文件超过大小限制或类型不支持`);
    }
  }}
/>
```

### 示例：全局文件拖拽上传

```tsx
import { createWindowFileDropListener } from '@flint-way/utils';

useEffect(() => {
  return createWindowFileDropListener({
    onActiveChange: setActive,
    onDropFiles: (files) => void uploadFiles(files),
  });
}, [uploadFiles]);
```

## 独立仓库 / Docker 构建说明

- 本地多仓开发推荐直接使用 `file:../../utils`。
- 若 `web` 独立执行 Docker 构建（构建上下文仅包含 `web/` 目录），建议将本仓库推送为独立 Git 仓库并打 Tag（如 `v0.1.0`），在 `package.json` 中切换为 Git 依赖或发布到私有/公有 npm registry。

## 常用脚本

```bash
npm run typecheck   # TypeScript 严格类型检查
npm run build       # 编译输出 dist/ 与 .d.ts 类型声明
```
