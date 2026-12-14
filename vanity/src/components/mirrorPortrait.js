import { MIRROR, PORTRAIT_CANVAS, PORTRAIT_PLACEMENT } from '../data/tangSceneLayout.js';
import { resolveLayers } from '../data/tangMakeups.js';
import { el } from '../utils/dom.js';

/**
 * 把妆容状态铺成一组绝对定位的图层（DOM 版）。
 * 梳妆台的铜镜与结篇页的展镜共用这一份定位逻辑，
 * 保证「镜中形象」与「结篇形象」的图层顺序、坐标、旋转、裁切完全一致。
 *
 * @param {HTMLElement} container 1199×1312 的人物容器
 * @param {Map} layerEls 复用的 img 节点表（key → img）
 * @param {object} makeup 妆容状态
 */
export function applyLayers(container, layerEls, makeup, options = {}) {
  const layers = resolveLayers(makeup);
  const seen = new Set();
  /* 结篇页在站点根目录，人物素材在 vanity/ 下，需要一层前缀；梳妆台本身不需要 */
  const base = options.assetBase || '';
  const withBase = (src) =>
    base && src && !/^(?:https?:|data:|blob:|\/)/i.test(src)
      ? base + String(src).replace(/^\.?\//, '')
      : src;

  for (const layer of layers) {
    seen.add(layer.key);
    let img = layerEls.get(layer.key);
    if (!img) {
      img = el('img', {
        class: 'portrait__layer',
        alt: '',
        draggable: 'false',
        decoding: 'async',
      });
      layerEls.set(layer.key, img);
      container.append(img);
    }
    if (img.getAttribute('src') !== withBase(layer.src)) img.setAttribute('src', withBase(layer.src));
    img.style.zIndex = String(layer.z);
    img.style.left = `${layer.x ?? 0}px`;
    img.style.top = `${layer.y ?? 0}px`;
    img.style.width = `${layer.w ?? PORTRAIT_CANVAS.width}px`;
    img.style.height = `${layer.h ?? PORTRAIT_CANVAS.height}px`;
    img.style.transformOrigin = 'center center';
    img.style.transform = layer.transform || 'none';
    img.style.clipPath = layer.clipPath || 'none';
    img.style.opacity = String(layer.opacity ?? 1);
    img.dataset.layer = layer.key;
  }

  for (const [key, img] of layerEls) {
    if (!seen.has(key)) {
      img.remove();
      layerEls.delete(key);
    }
  }

  return layers;
}

/**
 * 镜中人物：整幅 1199×1312 人物容器统一缩放后放入铜镜，
 * 再用从背景图检测出的镜面多边形遮罩限制可见范围。
 * 所有妆容、发髻、发饰图层共用同一原点，只调整整体 transform。
 */
export function createMirrorPortrait() {
  const layerEls = new Map();

  const portrait = el('div', {
    class: 'portrait',
    style: {
      transform: `translate(${PORTRAIT_PLACEMENT.x - MIRROR.box.x}px, ${
        PORTRAIT_PLACEMENT.y - MIRROR.box.y
      }px) scale(${PORTRAIT_PLACEMENT.scale})`,
    },
  });

  const el_ = el(
    'div',
    {
      class: 'mirror',
      style: {
        left: `${MIRROR.box.x}px`,
        top: `${MIRROR.box.y}px`,
        width: `${MIRROR.box.width}px`,
        height: `${MIRROR.box.height}px`,
        clipPath: MIRROR.clipPath,
        webkitClipPath: MIRROR.clipPath,
      },
      'data-canvas': `${PORTRAIT_CANVAS.width}x${PORTRAIT_CANVAS.height}`,
    },
    [
      portrait,
      el('div', { class: 'mirror__sheen' }),
      el('div', { class: 'mirror__vignette' }),
    ]
  );

  function update(makeup) {
    applyLayers(portrait, layerEls, makeup);
  }

  return { el: el_, update };
}

/** 预载全部人物图层，保证换妆即时、无闪白 */
export function preloadLayers(paths) {
  const run = () => {
    for (const src of paths) {
      const img = new Image();
      img.src = src;
    }
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 1800 });
  else setTimeout(run, 600);
}
