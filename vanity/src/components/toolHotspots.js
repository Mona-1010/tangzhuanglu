import { MIRROR, SCENE } from '../data/tangSceneLayout.js';
import { tangTools } from '../data/tangTools.js';
import { el, svgEl } from '../utils/dom.js';

/**
 * 透明妆具热区：直接覆盖在背景实物上的 SVG 形状。
 * 悬停时由 toolPreview 在妆具附近浮现介绍，点击仍打开器物档案。
 */
export function createToolHotspots({ onSelect, onHover, onHoverEnd, getFrame }) {
  const svg = svgEl('svg', {
    class: 'hotspots',
    width: SCENE.width,
    height: SCENE.height,
    viewBox: `0 0 ${SCENE.width} ${SCENE.height}`,
    'aria-label': '梳妆台上的妆具',
    role: 'group',
  });

  const labels = [];

  /** 屏幕坐标 → 场景坐标（场景整体缩放后使用） */
  function toScene(clientX, clientY) {
    const frame = getFrame?.();
    if (!frame || !frame.scale) return null;
    return {
      x: (clientX - frame.left) / frame.scale,
      y: (clientY - frame.top) / frame.scale,
      w: 0,
      h: 0,
    };
  }

  for (const tool of tangTools) {
    tool.hotspots.forEach((hotspot) => {
      const common = {
        class: hotspot.shape === 'ring' ? 'hotspot hotspot--ring' : 'hotspot',
        tabindex: '0',
        role: 'button',
        'aria-label': `${tool.fullName}，打开妆具`,
        'data-tool': tool.id,
      };
      let shape;
      let box;
      let anchor;

      if (hotspot.shape === 'ring') {
        shape = svgEl('circle', {
          ...common,
          cx: MIRROR.ring.cx,
          cy: MIRROR.ring.cy,
          r: MIRROR.ring.r,
          'stroke-width': MIRROR.ring.strokeWidth,
        });
        box = {
          x: MIRROR.ring.cx,
          y: MIRROR.ring.cy,
          w: 0,
          h: 0,
        };
        anchor = { x: MIRROR.ring.cx, y: MIRROR.ring.cy - MIRROR.ring.r - 16 };
      } else if (hotspot.shape === 'ellipse') {
        shape = svgEl('ellipse', {
          ...common,
          cx: hotspot.x + hotspot.w / 2,
          cy: hotspot.y + hotspot.h / 2,
          rx: hotspot.w / 2,
          ry: hotspot.h / 2,
        });
        box = { x: hotspot.x, y: hotspot.y, w: hotspot.w, h: hotspot.h };
        anchor = { x: hotspot.x + hotspot.w / 2, y: hotspot.y - 10 };
      } else {
        shape = svgEl('rect', {
          ...common,
          x: hotspot.x,
          y: hotspot.y,
          width: hotspot.w,
          height: hotspot.h,
          rx: Math.min(10, hotspot.h * 0.18),
        });
        box = { x: hotspot.x, y: hotspot.y, w: hotspot.w, h: hotspot.h };
        anchor = { x: hotspot.x + hotspot.w / 2, y: hotspot.y - 10 };
      }

      const centerBox = () => ({
        x: box.x + box.w / 2,
        y: box.y + box.h / 2,
        w: 0,
        h: 0,
      });

      const showAt = (point) => onHover?.(tool.id, point || centerBox());

      shape.addEventListener('pointerenter', (event) => {
        // 触屏没有悬停，轻触仍应直接打开档案
        if (event.pointerType === 'touch') return;
        showAt(hotspot.shape === "ring" ? toScene(event.clientX, event.clientY) : box);
      });
      shape.addEventListener('pointerleave', () => onHoverEnd?.());
      shape.addEventListener('focus', () => showAt(hotspot.shape === "ring" ? centerBox() : box));
      shape.addEventListener('blur', () => onHoverEnd?.());
      shape.addEventListener('click', () => {
        onHoverEnd?.();
        onSelect(tool.id);
      });
      shape.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onHoverEnd?.();
          onSelect(tool.id);
          shape.blur();
        }
      });

      svg.append(shape);

      if (hotspot.shape === 'ring') {
        labels.push({ x: MIRROR.ring.cx, y: MIRROR.ring.cy + MIRROR.ring.r + 28, text: tool.name });
      } else {
        labels.push({
          x: hotspot.x + hotspot.w / 2,
          y: hotspot.y + hotspot.h / 2,
          text: tool.name,
          small: true,
        });
      }
    });
  }

  const wrap = el('div', { class: 'hotspot-layer' }, [svg]);
  wrap.style.position = 'absolute';
  wrap.style.inset = '0';
  wrap.style.pointerEvents = 'none';
  svg.style.pointerEvents = 'none';
  for (const shape of svg.querySelectorAll('.hotspot')) shape.style.pointerEvents = 'all';
  for (const shape of svg.querySelectorAll('.hotspot--ring')) shape.style.pointerEvents = 'stroke';

  /** 调试模式：显示热区名称，便于人工核对定位 */
  function showDebugLabels(on) {
    for (const node of wrap.querySelectorAll('.debug-label')) node.remove();
    if (!on) return;
    for (const item of labels) {
      wrap.append(
        el('div', {
          class: 'debug-label',
          style: { left: `${item.x}px`, top: `${item.y}px` },
          text: item.text,
        })
      );
    }
    wrap.append(
      el('div', {
        class: 'debug-label',
        style: {
          left: `${MIRROR.box.x + MIRROR.box.width / 2}px`,
          top: `${MIRROR.box.y - 18}px`,
          color: '#c22',
        },
        text: '镜面遮罩',
      })
    );
  }

  return { el: wrap, showDebugLabels };
}
