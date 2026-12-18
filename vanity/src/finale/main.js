import { MIRROR, PORTRAIT_CANVAS, PORTRAIT_PLACEMENT } from '../data/tangSceneLayout.js';
import { makeupById, makeupGroups, resolveLayers } from '../data/tangMakeups.js';
import { makeupKnowledge } from '../data/tangKnowledge.js';
import { applyLayers } from '../components/mirrorPortrait.js';

/**
 * 结篇页专用入口（由 tools/build-local.mjs 打包为 src/jiepian.bundle.js）。
 * 只读复用梳妆台的数据与图层定位逻辑，不改动梳妆台本身：
 *   · 人物展镜：与铜镜同一套坐标（1199×1312 画布、同一镜面多边形、同一缩放原点）；
 *   · 妆样标签：直接取自素材表的分组名与选项名；
 *   · 形象导出：按图层顺序与 transform / clip-path 在 Canvas 上重绘，背景透明。
 * 所有人物素材都位于 vanity/ 下，页面在站点根目录，因此统一加前缀。
 */

const ASSET_BASE = 'vanity/';

function assetUrl(src) {
  if (!src) return '';
  if (/^(?:https?:|data:|blob:|\/)/i.test(src)) return src;
  return ASSET_BASE + String(src).replace(/^\.?\//, '');
}

/* 与梳妆台右下角状态条同一顺序，阅读习惯上更贴近「从底妆到发饰」 */
const LABEL_ORDER = [
  'base', 'blush', 'foreheadYellow', 'eyebrow', 'eye', 'lip',
  'huadian', 'mianye', 'xiehong', 'buyao', 'hairpin', 'hair', 'flower', 'comb',
];

/**
 * 校验收到的妆容状态：只保留当前素材表里真实存在、且分组正确的键值。
 * 地址栏里的状态可能来自旧链接或被手工改动（例如把发髻写成某个发饰的 id），
 * 未经校验直接渲染会让图层定位取不到参数，因此在入口处统一过滤。
 */
function sanitize(state) {
  const out = {};
  if (!state || typeof state !== 'object') return out;
  if (state.base === 'powder' || state.base === 'bare') out.base = state.base;
  for (const key of LABEL_ORDER) {
    if (key === 'base') continue;
    const group = makeupGroups[key];
    const value = state[group.stateKey];
    if (!value || typeof value !== 'string') continue;
    const option = makeupById.get(value);
    if (!option || option.category !== group.key) continue;
    out[group.stateKey] = value;
  }
  if (!out.hair) for (const key of ['flower','comb','buyao','hairpin']) delete out[key];
  return out;
}

/** 当前妆容的中文标签（分类 + 选项名） */
function describe(state) {
  const makeup = sanitize(state);
  const out = [];
  for (const key of LABEL_ORDER) {
    const group = makeupGroups[key];
    if (!group) continue;
    const value = makeup[group.stateKey];
    if (!value) continue;
    if (key === 'base') {
      out.push({ key, label: '底妆', name: value === 'powder' ? '白妆' : '素颜' });
      continue;
    }
    const option = makeupById.get(value);
    if (!option) continue;
    out.push({ key, label: group.tab, name: option.name });
  }
  return out;
}

/* ---------------------------- 展镜中的人物 ---------------------------- */

const OFFSET = {
  x: PORTRAIT_PLACEMENT.x - MIRROR.box.x,
  y: PORTRAIT_PLACEMENT.y - MIRROR.box.y,
};

/**
 * 在展镜里铺开人物图层。
 * 镜面裁切框的宽高由 CSS 决定，这里只按比例换算出整体 transform，
 * 图层自身的坐标、图层顺序、旋转与裁切全部沿用 resolveLayers()。
 */
function mountPortrait({ host, glass, makeup }) {
  const layerEls = new Map();

  function relayout() {
    const width = glass.clientWidth;
    if (!width) return;
    const unit = width / MIRROR.box.width;
    host.style.transform =
      `translate(${OFFSET.x * unit}px, ${OFFSET.y * unit}px) ` +
      `scale(${PORTRAIT_PLACEMENT.scale * unit})`;
  }

  function update(next) {
    applyLayers(host, layerEls, sanitize(next), { assetBase: ASSET_BASE });
  }

  glass.style.clipPath = MIRROR.clipPath;
  glass.style.webkitClipPath = MIRROR.clipPath;
  update(makeup);
  relayout();

  return { update, relayout };
}

/* ------------------------------ 镜缘纹样 ------------------------------ */

function polygonPoints(polygon, scale) {
  const cx = MIRROR.box.width / 2;
  const cy = MIRROR.box.height / 2;
  return polygon.map(function (pair) {
    const x = (pair[0] / 100) * MIRROR.box.width;
    const y = (pair[1] / 100) * MIRROR.box.height;
    return [cx + (x - cx) * scale, cy + (y - cy) * scale];
  });
}

function polygonPath(points) {
  let d = '';
  for (let i = 0; i < points.length; i++) {
    d += (i ? 'L' : 'M') + points[i][0].toFixed(2) + ' ' + points[i][1].toFixed(2) + ' ';
  }
  return d + 'Z';
}

const NS = 'http://www.w3.org/2000/svg';

function node(tag, attrs) {
  const el = document.createElementNS(NS, tag);
  for (const key in attrs) {
    if (attrs[key] != null) el.setAttribute(key, String(attrs[key]));
  }
  return el;
}

/**
 * 镜缘直接沿着梳妆台那面铜镜的多边形外扩而成：
 * 内外两条同形轮廓之间填铜色，因此展镜的开口与梳妆台铜镜完全同形，
 * 不会出现「圆框裁掉镜中形象」的问题。
 */
function buildRim(svg) {
  if (!svg) return;

  const unit = MIRROR.box.width;
  const rimWidth = unit * 0.058;
  const middleScale = 1 + (rimWidth * 0.5) / unit;
  const outerScale = 1 + rimWidth / unit;
  const haloScale = 1 + (rimWidth * 1.55) / unit;
  const bevelScale = 1 + (rimWidth * 0.12) / unit;
  const innerLineScale = 1 + (rimWidth * 0.2) / unit;
  const outerLineScale = 1 + (rimWidth * 0.84) / unit;
  const tickScale = 1 + (rimWidth * 0.34) / unit;

  const inner = polygonPoints(MIRROR.polygon, 1);
  const bevel = polygonPoints(MIRROR.polygon, bevelScale);
  const innerLine = polygonPoints(MIRROR.polygon, innerLineScale);
  const middle = polygonPoints(MIRROR.polygon, middleScale);
  const outerLine = polygonPoints(MIRROR.polygon, outerLineScale);
  const ticks = polygonPoints(MIRROR.polygon, tickScale);
  const outer = polygonPoints(MIRROR.polygon, outerScale);
  const halo = polygonPoints(MIRROR.polygon, haloScale);

  svg.setAttribute('viewBox', `0 0 ${MIRROR.box.width} ${MIRROR.box.height}`);
  while (svg.firstChild) svg.removeChild(svg.firstChild);

  const defs = node('defs', {});

  /* 铜色：斜向的明暗变化，让镜缘像打磨过的铜 */
  const metal = node('linearGradient', { id: 'jzRimMetal', x1: '0', y1: '0', x2: '1', y2: '1' });
  [
    ['0', '#cfa976'],
    ['0.16', '#b28b56'],
    ['0.38', '#8c6838'],
    ['0.56', '#75522a'],
    ['0.74', '#9c7647'],
    ['0.9', '#c3a374'],
    ['1', '#d9bd93'],
  ].forEach(function (stop) {
    metal.appendChild(node('stop', { offset: stop[0], 'stop-color': stop[1] }));
  });

  /* 镜缘上的一层旧色，避免整圈过于新亮 */
  const patina = node('linearGradient', { id: 'jzRimPatina', x1: '0', y1: '0', x2: '0.3', y2: '1' });
  patina.appendChild(node('stop', { offset: '0', 'stop-color': 'rgba(72,52,30,0.34)' }));
  patina.appendChild(node('stop', { offset: '0.42', 'stop-color': 'rgba(72,52,30,0.06)' }));
  patina.appendChild(node('stop', { offset: '1', 'stop-color': 'rgba(72,52,30,0.3)' }));

  const innerLight = node('radialGradient', { id: 'jzRimGlow', cx: '0.36', cy: '0.24', r: '0.92' });
  innerLight.appendChild(node('stop', { offset: '0', 'stop-color': 'rgba(255,248,232,0.6)' }));
  innerLight.appendChild(node('stop', { offset: '0.5', 'stop-color': 'rgba(255,248,232,0.1)' }));
  innerLight.appendChild(node('stop', { offset: '1', 'stop-color': 'rgba(255,248,232,0)' }));

  defs.appendChild(metal);
  defs.appendChild(patina);
  defs.appendChild(innerLight);
  svg.appendChild(defs);

  /* 外沿一圈极淡的虚光，让镜缘与纸面自然过渡 */
  svg.appendChild(node('path', { d: polygonPath(halo), fill: 'rgba(120,90,54,0.09)' }));

  /* 铜色镜缘本体 */
  svg.appendChild(node('path', {
    d: polygonPath(inner) + ' ' + polygonPath(outer),
    'fill-rule': 'evenodd',
    fill: 'url(#jzRimMetal)',
  }));
  svg.appendChild(node('path', {
    d: polygonPath(inner) + ' ' + polygonPath(outer),
    'fill-rule': 'evenodd',
    fill: 'url(#jzRimPatina)',
  }));

  /* 内外沿的细线 + 靠内的倒角高光 */
  svg.appendChild(node('path', {
    d: polygonPath(inner), fill: 'none',
    stroke: 'rgba(74,50,26,0.66)', 'stroke-width': 1.3,
  }));
  svg.appendChild(node('path', {
    d: polygonPath(bevel), fill: 'none',
    stroke: 'rgba(255,247,232,0.44)', 'stroke-width': 1.5,
  }));
  svg.appendChild(node('path', {
    d: polygonPath(innerLine), fill: 'none',
    stroke: 'rgba(64,42,20,0.32)', 'stroke-width': 0.9,
  }));
  svg.appendChild(node('path', {
    d: polygonPath(outerLine), fill: 'none',
    stroke: 'rgba(255,244,222,0.26)', 'stroke-width': 0.9,
  }));
  svg.appendChild(node('path', {
    d: polygonPath(outer), fill: 'none',
    stroke: 'rgba(86,60,32,0.5)', 'stroke-width': 1,
  }));

  /* 联珠纹：沿线等距的细珠 */
  svg.appendChild(node('path', {
    d: polygonPath(middle), fill: 'none',
    stroke: 'rgba(255,247,228,0.82)', 'stroke-width': 3.2,
    'stroke-linecap': 'round', 'stroke-dasharray': '0.1 17.5', opacity: '0.66',
  }));

  /* 内缘的短刻线，像铜镜边缘的细刻 */
  svg.appendChild(node('path', {
    d: polygonPath(ticks), fill: 'none',
    stroke: 'rgba(64,42,20,0.36)', 'stroke-width': 1.2,
    'stroke-linecap': 'round', 'stroke-dasharray': '2.4 24', opacity: '0.72',
  }));

  /* 四方团花：镜缘上的四个小节点 */
  const rosettes = [0, 27, 54, 81].map(function (index) {
    const point = middle[index % middle.length];
    const group = node('g', { transform: `translate(${point[0].toFixed(2)} ${point[1].toFixed(2)})` });
    group.appendChild(node('circle', { r: 9.4, fill: 'rgba(58,38,18,0.32)' }));
    group.appendChild(node('circle', { r: 8.4, fill: 'rgba(240,220,186,0.62)' }));
    for (let i = 0; i < 4; i++) {
      group.appendChild(node('ellipse', {
        rx: 8.2, ry: 3.3, cx: 0, cy: 0,
        transform: `rotate(${i * 45})`,
        fill: 'rgba(80,52,24,0.62)',
      }));
    }
    group.appendChild(node('circle', { r: 2.6, fill: 'rgba(66,42,20,0.7)' }));
    group.appendChild(node('circle', {
      r: 8.6, fill: 'none', stroke: 'rgba(255,246,226,0.55)', 'stroke-width': 0.9,
    }));
    return group;
  });
  rosettes.forEach(function (group) { svg.appendChild(group); });

  /* 对角上的四枚小菱钉，让镜缘有疏密节奏 */
  const studs = [13, 40, 67, 94].map(function (index) {
    const point = middle[index % middle.length];
    return node('rect', {
      x: (point[0] - 2.4).toFixed(2),
      y: (point[1] - 2.4).toFixed(2),
      width: 4.8, height: 4.8, rx: 0.8,
      transform: `rotate(45 ${point[0].toFixed(2)} ${point[1].toFixed(2)})`,
      fill: 'rgba(96,66,34,0.5)',
      stroke: 'rgba(255,246,226,0.4)',
      'stroke-width': 0.7,
    });
  });
  studs.forEach(function (stud) { svg.appendChild(stud); });

  /* 镜面内侧的一层暖光，压住人物与镜缘的交界 */
  svg.appendChild(node('path', {
    d: polygonPath(inner), fill: 'none',
    stroke: 'url(#jzRimGlow)', 'stroke-width': 11,
  }));
}

/* ------------------------------ 高清导出 ------------------------------ */

function parseTransform(value) {
  const out = { rotate: 0, scale: 1 };
  if (!value || value === 'none') return out;
  const rotate = /rotate\(\s*(-?[\d.]+)deg\s*\)/.exec(value);
  const scale = /scale\(\s*(-?[\d.]+)\s*\)/.exec(value);
  if (rotate) out.rotate = parseFloat(rotate[1]);
  if (scale) out.scale = parseFloat(scale[1]);
  return out;
}

function parseInset(value, width, height) {
  const out = { top: 0, right: 0, bottom: 0, left: 0 };
  if (!value || value === 'none') return out;
  const match = /inset\(([^)]*)\)/.exec(value);
  if (!match) return out;
  const parts = match[1].trim().split(/\s+/).filter(Boolean);
  const map = { 0: 'top', 1: 'right', 2: 'bottom', 3: 'left' };
  const resolved = [];
  for (let i = 0; i < 4 && i < parts.length; i++) {
    const text = parts[i];
    resolved.push(text.endsWith('%')
      ? (parseFloat(text) / 100) * (i % 2 === 1 ? width : height)
      : parseFloat(text) || 0);
  }
  /* CSS inset 的一到四个值按 上 / 左右 / 下 的规则展开 */
  if (resolved.length === 1) resolved.push(resolved[0], resolved[0], resolved[0]);
  else if (resolved.length === 2) resolved.push(resolved[0], resolved[1]);
  else if (resolved.length === 3) resolved.push(resolved[1]);
  for (let i = 0; i < 4; i++) {
    out[map[i]] = resolved[i] || 0;
  }
  return out;
}

function layerBox(layer) {
  const width = layer.w ?? PORTRAIT_CANVAS.width;
  const height = layer.h ?? PORTRAIT_CANVAS.height;
  const x = layer.x ?? 0;
  const y = layer.y ?? 0;
  const transform = parseTransform(layer.transform);
  const rad = (transform.rotate * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const boxWidth = (width * cos + height * sin) * transform.scale;
  const boxHeight = (width * sin + height * cos) * transform.scale;
  const cx = x + width / 2;
  const cy = y + height / 2;
  return {
    x0: cx - boxWidth / 2,
    y0: cy - boxHeight / 2,
    x1: cx + boxWidth / 2,
    y1: cy + boxHeight / 2,
  };
}

function unionBounds(layers) {
  let bounds = null;
  for (const layer of layers) {
    const box = layerBox(layer);
    if (!bounds) {
      bounds = { x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1 };
      continue;
    }
    bounds.x0 = Math.min(bounds.x0, box.x0);
    bounds.y0 = Math.min(bounds.y0, box.y0);
    bounds.x1 = Math.max(bounds.x1, box.x1);
    bounds.y1 = Math.max(bounds.y1, box.y1);
  }
  if (!bounds) bounds = { x0: 0, y0: 0, x1: PORTRAIT_CANVAS.width, y1: PORTRAIT_CANVAS.height };

  /* 人物完整落幅，并留出一圈呼吸空间；发髻/步摇的负坐标同样不被切掉 */
  const pad = 14;
  return {
    x0: Math.floor(bounds.x0 - pad),
    y0: Math.floor(bounds.y0 - pad),
    x1: Math.ceil(bounds.x1 + pad),
    y1: Math.ceil(bounds.y1 + pad),
    width: Math.ceil(bounds.x1 - bounds.x0 + pad * 2),
    height: Math.ceil(bounds.y1 - bounds.y0 + pad * 2),
  };
}

function loadImage(src) {
  return new Promise(function (resolve) {
    const img = new Image();
    img.decoding = 'sync';
    img.onload = function () { resolve(img); };
    img.onerror = function () { resolve(null); };
    img.src = src;
  });
}

/**
 * 把当前妆容重绘到 Canvas：透明背景、按图层顺序叠加，
 * 逐层复现 left/top/width/height、transform-origin 居中的 rotate+scale、
 * 以及 clip-path inset 的裁切，尺寸按 bounds 输出。
 */
async function renderPng(makeup, scale) {
  const ratio = scale || 2;
  const layers = resolveLayers(sanitize(makeup));
  const bounds = unionBounds(layers);

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bounds.width * ratio);
  canvas.height = Math.round(bounds.height * ratio);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建画布');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(ratio, ratio);
  ctx.translate(-bounds.x0, -bounds.y0);

  for (const layer of layers) {
    const image = await loadImage(assetUrl(layer.src));
    if (!image) continue;

    const width = layer.w ?? PORTRAIT_CANVAS.width;
    const height = layer.h ?? PORTRAIT_CANVAS.height;
    const x = layer.x ?? 0;
    const y = layer.y ?? 0;
    const transform = parseTransform(layer.transform);
    const clip = parseInset(layer.clipPath, width, height);

    ctx.save();
    ctx.globalAlpha = layer.opacity ?? 1;
    ctx.translate(x + width / 2, y + height / 2);
    if (transform.rotate) ctx.rotate((transform.rotate * Math.PI) / 180);
    if (transform.scale !== 1) ctx.scale(transform.scale, transform.scale);

    if (clip.top || clip.right || clip.bottom || clip.left) {
      ctx.beginPath();
      ctx.rect(
        -width / 2 + clip.left,
        -height / 2 + clip.top,
        Math.max(0, width - clip.left - clip.right),
        Math.max(0, height - clip.top - clip.bottom)
      );
      ctx.clip();
    }

    ctx.drawImage(image, -width / 2, -height / 2, width, height);
    ctx.restore();
  }

  return { canvas, bounds, ratio };
}

function compactArchive(entry) {
  // Reuse complete sentences from verified archive prose, never editorial metadata.
  const sentences = (entry.intro || []).flatMap(part=>
    (part.text || '').match(/[^。！？]+[。！？]?/g) || []
  ).map(s=>s.trim()).filter(Boolean);
  const first = sentences[0] || '';
  const next = sentences[1] || '';
  return first.length < 25 && first.length + next.length <= 65 ? first + next : first;
}

function selectedArchives(state) {
  const clean = sanitize(state);
  return LABEL_ORDER.map(key => {
    const id = key === 'base' ? (clean.base === 'powder' ? 'TANG_M006' : null) : clean[key];
    const entry = makeupKnowledge[id];
    if (!entry) return null;
    return { label: makeupGroups[key].tab, name: makeupById.get(id)?.name || entry.name, period: entry.category === '眉妆' ? entry.period : '', summary: compactArchive(entry), intro: entry.intro || [], images: (entry.images || []).map(i=>({...i,src:assetUrl(i.src)})) };
  }).filter(Boolean);
}

window.TZL_TANG = {
  selectedArchives,
  PORTRAIT_CANVAS,
  MIRROR,
  assetUrl,
  sanitize,
  describe,
  mountPortrait,
  buildRim,
  renderPng,
};
