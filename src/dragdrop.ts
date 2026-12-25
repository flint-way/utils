export interface WindowFileDropOptions {
  /** 当拖拽遮罩激活状态变化时回调 */
  onActiveChange?: (active: boolean) => void;
  /** 松开并成功获取到文件列表时回调 */
  onDropFiles: (files: File[]) => void;
  /** 可选自定义目标，默认为 window */
  target?: Window;
}

function dataTransferHasFiles(dt: DataTransfer | null): boolean {
  return Boolean(dt && Array.from(dt.types || []).includes('Files'));
}

/**
 * 注册全局窗口文件拖拽监听器（自动处理嵌套子节点导致的 dragenter/dragleave 抖动）。
 * 返回清理函数，可直接用于 React useEffect cleanup。
 */
export function createWindowFileDropListener(options: WindowFileDropOptions): () => void {
  const target = options.target ?? (typeof window !== 'undefined' ? window : undefined);
  if (!target) return () => {};

  let depth = 0;
  let active = false;

  const setActive = (next: boolean) => {
    if (active === next) return;
    active = next;
    options.onActiveChange?.(next);
  };

  const onEnter = (e: DragEvent) => {
    if (!dataTransferHasFiles(e.dataTransfer)) return;
    depth += 1;
    setActive(true);
  };

  const onLeave = () => {
    depth = Math.max(0, depth - 1);
    if (depth === 0) setActive(false);
  };

  const onOver = (e: DragEvent) => {
    if (dataTransferHasFiles(e.dataTransfer)) {
      e.preventDefault();
    }
  };

  const onDrop = (e: DragEvent) => {
    if (!dataTransferHasFiles(e.dataTransfer)) return;
    e.preventDefault();
    depth = 0;
    setActive(false);
    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length > 0) {
      options.onDropFiles(files);
    }
  };

  target.addEventListener('dragenter', onEnter);
  target.addEventListener('dragleave', onLeave);
  target.addEventListener('dragover', onOver);
  target.addEventListener('drop', onDrop);

  return () => {
    target.removeEventListener('dragenter', onEnter);
    target.removeEventListener('dragleave', onLeave);
    target.removeEventListener('dragover', onOver);
    target.removeEventListener('drop', onDrop);
  };
}
