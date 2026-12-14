/* Generated from the editable modules by tools/build-local.mjs. */
(()=>{
const modules={
"src/finale/main.js":function(require){
const { MIRROR, PORTRAIT_CANVAS, PORTRAIT_PLACEMENT } = require("src/data/tangSceneLayout.js");
const { makeupById, makeupGroups, resolveLayers } = require("src/data/tangMakeups.js");
const { applyLayers } = require("src/components/mirrorPortrait.js");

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

window.TZL_TANG = {
  PORTRAIT_CANVAS,
  MIRROR,
  assetUrl,
  sanitize,
  describe,
  mountPortrait,
  buildRim,
  renderPng,
};

return {};
},
"src/data/tangSceneLayout.js":function(require){
const { mirrorMask, mirrorMaskPolygonCss } = require("src/data/mirrorMask.js");

/**
 * 唐代场景布局配置（集中管理，便于后续宋/明/清沿用同一套机制）。
 * 坐标系：1672 × 941，原点在左上角，X 向右，Y 向下。
 */
const SCENE = {
  dynasty: '唐',
  width: 1672,
  height: 941,
  background: 'assets/tang/scene/study.png',
  /** 留边颜色取自背景上缘 / 下缘，避免出现白色网页背景 */
  edgeTop: '#eec9ad',
  edgeBottom: '#a5694d',
};

/** 人物画布：所有妆容、发髻、发饰图层共用的 1199×1312 坐标系 */
const PORTRAIT_CANVAS = { width: 1199, height: 1312 };

/**
 * 整个人物容器在场景中的统一放置参数。
 * 只允许通过这里调整：所有妆容状态共用同一组数值，绝不单独缩放某一图层。
 * 亲测取值：scale 0.50 时，最高发髻与簪花恰好落在镜面内部；
 * 眉线约在镜面 y≈338，肩线自然被镜面下缘裁切。
 */
const PORTRAIT_PLACEMENT = {
  scale: 0.5,
  /** 缩放后人物容器左上角在场景坐标系中的位置 */
  x: 572,
  y: 114,
};

/** 镜面遮罩：由 tools/sync-assets.mjs 从正式背景图检测得到 */
const MIRROR = {
  box: mirrorMask.box,
  polygon: mirrorMask.polygon,
  clipPath: `polygon(${mirrorMaskPolygonCss})`,
  /** 镜框细窄介绍热区（环形） */
  ring: { cx: 883, cy: 350, r: 296, strokeWidth: 44 },
};

/**
 * 图层顺序（数值越大越靠上）。
 * 步摇、簪钗位于发髻之下，使簪杆自然被头发遮住；
 * 簪花、梳背位于发髻表面。
 */
const LAYER_ORDER = {
  base: 10,
  blush: 20,
  foreheadYellow: 30,
  eyebrow: 40,
  eye: 45,
  lip: 50,
  huadian: 60,
  mianye: 62,
  xiehong: 64,
  buyao: 70,
  hairpin: 72,
  hair: 80,
  flower: 90,
  comb: 92,
};

/** 妆具热区在场景坐标系中的位置（形状：rect / ellipse / ring） */
const HOTSPOT_SHAPES = { rect: 'rect', ellipse: 'ellipse', ring: 'ring' };

return {SCENE,PORTRAIT_CANVAS,PORTRAIT_PLACEMENT,MIRROR,LAYER_ORDER,HOTSPOT_SHAPES};
},
"src/data/mirrorMask.js":function(require){
/* 由 tools/sync-assets.mjs 自动生成，请勿手改。
 * 铜镜内缘遮罩：从正式背景图中检测得到，避免人物覆盖外部金色镜框。
 * box 为遮罩在 1672×941 场景坐标系中的外接矩形；
 * polygon 为百分比坐标（相对 box），可直接用于 CSS clip-path。
 */
const mirrorMask = {
  "box": {
    "x": 614,
    "y": 87.79,
    "width": 537,
    "height": 523.21
  },
  "polygon": [
    [
      100,
      50.116
    ],
    [
      99.916,
      53.094
    ],
    [
      99.663,
      56.062
    ],
    [
      99.242,
      59.01
    ],
    [
      98.655,
      61.928
    ],
    [
      97.903,
      64.806
    ],
    [
      96.99,
      67.635
    ],
    [
      95.918,
      70.404
    ],
    [
      94.525,
      73.018
    ],
    [
      93.314,
      75.727
    ],
    [
      91.79,
      78.263
    ],
    [
      90.125,
      80.703
    ],
    [
      88.324,
      83.041
    ],
    [
      86.259,
      85.135
    ],
    [
      84.214,
      87.234
    ],
    [
      82.173,
      89.354
    ],
    [
      79.784,
      91.049
    ],
    [
      77.415,
      92.752
    ],
    [
      74.953,
      94.31
    ],
    [
      72.408,
      95.719
    ],
    [
      69.713,
      96.798
    ],
    [
      67.035,
      97.89
    ],
    [
      64.3,
      98.82
    ],
    [
      61.474,
      99.399
    ],
    [
      58.565,
      99.43
    ],
    [
      55.714,
      99.473
    ],
    [
      52.887,
      99.343
    ],
    [
      50.093,
      100
    ],
    [
      47.278,
      99.725
    ],
    [
      44.494,
      99.283
    ],
    [
      41.75,
      98.677
    ],
    [
      39.056,
      97.911
    ],
    [
      36.367,
      97.172
    ],
    [
      33.788,
      96.094
    ],
    [
      31.211,
      95.043
    ],
    [
      28.698,
      93.84
    ],
    [
      26.257,
      92.489
    ],
    [
      23.897,
      90.995
    ],
    [
      21.625,
      89.363
    ],
    [
      19.57,
      87.451
    ],
    [
      17.378,
      85.705
    ],
    [
      15.553,
      83.561
    ],
    [
      13.574,
      81.566
    ],
    [
      11.705,
      79.448
    ],
    [
      10.108,
      77.107
    ],
    [
      8.485,
      74.771
    ],
    [
      6.992,
      72.332
    ],
    [
      5.636,
      69.798
    ],
    [
      4.421,
      67.177
    ],
    [
      3.353,
      64.477
    ],
    [
      2.256,
      61.752
    ],
    [
      1.495,
      58.911
    ],
    [
      0.894,
      56.018
    ],
    [
      0.457,
      53.083
    ],
    [
      0,
      50.116
    ],
    [
      0.085,
      47.126
    ],
    [
      0.154,
      44.125
    ],
    [
      0.578,
      41.155
    ],
    [
      0.988,
      38.171
    ],
    [
      1.569,
      35.206
    ],
    [
      2.496,
      32.335
    ],
    [
      3.584,
      29.525
    ],
    [
      4.829,
      26.784
    ],
    [
      6.389,
      24.218
    ],
    [
      7.774,
      21.548
    ],
    [
      9.464,
      19.071
    ],
    [
      11.292,
      16.699
    ],
    [
      13.25,
      14.44
    ],
    [
      15.589,
      12.58
    ],
    [
      17.894,
      10.731
    ],
    [
      20.291,
      9.029
    ],
    [
      22.669,
      7.32
    ],
    [
      25.14,
      5.756
    ],
    [
      27.779,
      4.513
    ],
    [
      30.474,
      3.434
    ],
    [
      33.215,
      2.521
    ],
    [
      35.94,
      1.595
    ],
    [
      38.756,
      1.018
    ],
    [
      41.556,
      0.424
    ],
    [
      44.386,
      -0.001
    ],
    [
      47.256,
      0.125
    ],
    [
      50.093,
      0.04
    ],
    [
      52.919,
      0.316
    ],
    [
      55.736,
      0.569
    ],
    [
      58.501,
      1.177
    ],
    [
      61.216,
      1.948
    ],
    [
      63.872,
      2.876
    ],
    [
      66.525,
      3.778
    ],
    [
      69.123,
      4.837
    ],
    [
      71.572,
      6.221
    ],
    [
      74.022,
      7.577
    ],
    [
      76.392,
      9.077
    ],
    [
      78.672,
      10.715
    ],
    [
      80.976,
      12.341
    ],
    [
      83.063,
      14.248
    ],
    [
      85.175,
      16.145
    ],
    [
      87.04,
      18.296
    ],
    [
      88.78,
      20.555
    ],
    [
      90.545,
      22.809
    ],
    [
      92.185,
      25.173
    ],
    [
      93.527,
      27.728
    ],
    [
      94.721,
      30.357
    ],
    [
      95.94,
      32.989
    ],
    [
      97.011,
      35.699
    ],
    [
      97.749,
      38.523
    ],
    [
      98.508,
      41.354
    ],
    [
      99.293,
      44.213
    ],
    [
      99.544,
      47.16
    ]
  ]
};

const mirrorMaskPolygonCss = mirrorMask.polygon
  .map(([x, y]) => `${x}% ${y}%`)
  .join(', ');

return {mirrorMask,mirrorMaskPolygonCss};
},
"src/data/tangMakeups.js":function(require){
const { tangAssetMeta } = require("src/data/tangAssetMeta.js");
const { hairPlacement, accessoryPlacement, accessoryMeta } = require("src/data/tangPlacement.js");

const makeupGroups = {
  base: {
    key: 'base',
    stateKey: 'base',
    mode: 'exclusive',
    archiveLabel: '唐 · 底妆',
    tab: '底妆',
    heading: '敷粉',
    lead: '素颜与白粉，二者择一，其余妆容皆不动。',
    thumb: { w: 46, h: 46 },
    layout: 'list',
  },
  eyebrow: {
    key: 'eyebrow',
    stateKey: 'eyebrow',
    mode: 'exclusive',
    archiveLabel: '唐 · 眉式',
    tab: '眉妆',
    heading: '择眉',
    lead: '择一眉式，为镜中人妆点。',
    thumb: { w: 78, h: 34 },
    layout: 'list',
  },
  blush: {
    key: 'blush',
    stateKey: 'blush',
    mode: 'exclusive',
    archiveLabel: '唐 · 颊妆',
    tab: '胭脂',
    heading: '匀面',
    lead: '八种胭脂，浓淡各别，一次只施一种。',
    thumb: { w: 62, h: 46 },
    layout: 'list',
  },
  eye: {
    key: 'eye', stateKey: 'eye', mode: 'exclusive', archiveLabel: '唐 · 眼妆',
    tab: '眼妆', heading: '绘眼', lead: '择一眼妆，可与眉妆同时施用。',
    thumb: { w: 78, h: 40 }, layout: 'list',
  },
  lip: {
    key: 'lip',
    stateKey: 'lip',
    mode: 'exclusive',
    archiveLabel: '唐 · 唇式',
    tab: '唇妆',
    heading: '点唇',
    lead: '择一唇色，朱唇之上只留一种。',
    thumb: { w: 50, h: 36 },
    layout: 'list',
  },
  foreheadYellow: {
    key: 'foreheadYellow',
    stateKey: 'foreheadYellow',
    mode: 'toggle',
    archiveLabel: '唐 · 额妆',
    tab: '额黄',
    heading: '涂黄',
    lead: '额黄可与花钿同时施用，可开可关。',
    thumb: { w: 70, h: 40 },
    layout: 'list',
  },
  huadian: {
    key: 'huadian',
    stateKey: 'huadian',
    mode: 'exclusive',
    archiveLabel: '唐 · 花钿',
    tab: '花钿',
    heading: '花钿',
    lead: '十一种额间纹样，一次择一。',
    thumb: { w: 36, h: 36 },
    layout: 'grid',
  },
  mianye: {
    key: 'mianye',
    stateKey: 'mianye',
    mode: 'toggle',
    archiveLabel: '唐 · 面靥',
    tab: '面靥',
    heading: '点靥',
    lead: '两颊点饰，可独立开关。',
    thumb: { w: 58, h: 30 },
    layout: 'list',
  },
  xiehong: {
    key: 'xiehong',
    stateKey: 'xiehong',
    mode: 'exclusive',
    archiveLabel: '唐 · 斜红',
    tab: '斜红',
    heading: '斜红',
    lead: '面侧红饰，可与花钿、面靥并用。',
    thumb: { w: 58, h: 30 },
    layout: 'list',
  },
  hair: {
    key: 'hair',
    stateKey: 'hair',
    mode: 'exclusive',
    archiveLabel: '唐 · 发髻',
    tab: '发髻',
    heading: '绾髻',
    lead: '七款完整髻式，一次只挽一种。',
    thumb: { w: 54, h: 58 },
    layout: 'list',
  },
  flower: {
    key: 'flower',
    stateKey: 'flower',
    mode: 'exclusive',
    archiveLabel: '唐 · 簪花',
    tab: '簪花',
    heading: '簪花',
    lead: '花饰簪于髻上，一次择一，可与簪钗同用。',
    thumb: { w: 44, h: 34 },
    layout: 'grid',
  },
  comb: {
    key: 'comb',
    stateKey: 'comb',
    mode: 'exclusive',
    archiveLabel: '唐 · 梳背',
    tab: '梳背',
    heading: '插梳',
    lead: '梳背插于髻前，一次择一。',
    thumb: { w: 56, h: 36 },
    layout: 'list',
  },
  buyao: {
    key: 'buyao',
    stateKey: 'buyao',
    mode: 'exclusive',
    archiveLabel: '唐 · 步摇',
    tab: '步摇',
    heading: '步摇',
    lead: '步摇垂珠随步而动，一次择一。',
    thumb: { w: 56, h: 44 },
    layout: 'list',
  },
  hairpin: {
    key: 'hairpin',
    stateKey: 'hairpin',
    mode: 'exclusive',
    archiveLabel: '唐 · 簪钗',
    tab: '簪钗',
    heading: '簪钗',
    lead: '七款簪钗，一次择一，佩戴于髻上。',
    thumb: { w: 44, h: 32 },
    layout: 'grid',
  },
};

const tangMakeups = [
  {
    "id": "TANG_M007",
    "name": "素颜",
    "category": "base",
    "assetPath": "assets/tang/portrait/bare.png",
    "archiveId": "A_TANG_M007",
    "layerOrder": 10,
    "exclusiveGroup": "base",
    "value": "bare",
    "intro": "未叠加粉妆的初始人物底图。"
  },
  {
    "id": "TANG_M006",
    "databaseId": "TANG_V2_M001",
    "name": "白妆",
    "category": "base",
    "assetPath": "assets/tang/portrait/powder.png",
    "archiveId": "A_TANG_V2_M001",
    "layerOrder": 10,
    "exclusiveGroup": "base",
    "value": "powder",
    "intro": "薄施白粉，保留自然面部轮廓"
  },
  {
    "id": "TANG_V2_M002",
    "databaseId": "TANG_V2_M002",
    "name": "桃花妆",
    "category": "blush",
    "assetPath": "assets/tang/makeup/胭脂/唐代_桃花妆.png",
    "archiveId": "A_TANG_V2_M002",
    "layerOrder": 20,
    "exclusiveGroup": "blush",
    "intro": "两颊浅红，柔和晕染"
  },
  {
    "id": "TANG_V2_M003",
    "databaseId": "TANG_V2_M003",
    "name": "飞霞妆",
    "category": "blush",
    "assetPath": "assets/tang/makeup/胭脂/唐代_飞霞妆.png",
    "archiveId": "A_TANG_V2_M003",
    "layerOrder": 20,
    "exclusiveGroup": "blush",
    "intro": "薄施朱色后覆粉，白里透红"
  },
  {
    "id": "TANG_V2_M004",
    "databaseId": "TANG_V2_M004",
    "name": "圆形红晕妆",
    "category": "blush",
    "assetPath": "assets/tang/makeup/胭脂/唐代_圆形红晕妆.png",
    "archiveId": "A_TANG_V2_M004",
    "layerOrder": 20,
    "exclusiveGroup": "blush",
    "intro": "双颊圆形红晕，边缘较明确"
  },
  {
    "id": "TANG_V2_M005",
    "databaseId": "TANG_V2_M005",
    "name": "红妆1",
    "category": "blush",
    "assetPath": "assets/tang/makeup/胭脂/唐代_红妆1.png",
    "archiveId": "A_TANG_V2_M005",
    "layerOrder": 20,
    "exclusiveGroup": "blush",
    "intro": "额际、眼睑、双颊、下颌施红"
  },
  {
    "id": "TANG_V2_M006",
    "databaseId": "TANG_V2_M006",
    "name": "红妆2",
    "category": "blush",
    "assetPath": "assets/tang/makeup/胭脂/唐代_红妆2.png",
    "archiveId": "A_TANG_V2_M005",
    "layerOrder": 20,
    "exclusiveGroup": "blush",
    "intro": "眼睑、脸颊与下颌局部点染"
  },
  {
    "id": "TANG_V2_M007",
    "databaseId": "TANG_V2_M007",
    "name": "红妆3",
    "category": "blush",
    "assetPath": "assets/tang/makeup/胭脂/唐代_红妆3.png",
    "archiveId": "A_TANG_V2_M005",
    "layerOrder": 20,
    "exclusiveGroup": "blush",
    "intro": "脸颊与眼睑浅施红色"
  },
  {
    "id": "TANG_V2_M025",
    "databaseId": "TANG_V2_M025",
    "name": "红妆4",
    "category": "blush",
    "assetPath": "assets/tang/makeup/胭脂/唐代_红妆4.png",
    "archiveId": "A_TANG_V2_M005",
    "layerOrder": 20,
    "exclusiveGroup": "blush",
    "intro": "红晕扩展至鼻翼与眼眶"
  },
  {
    "id": "TANG_V2_M027",
    "databaseId": "TANG_V2_M027",
    "name": "酒晕妆",
    "category": "blush",
    "assetPath": "assets/tang/makeup/胭脂/唐代_酒晕妆.png",
    "archiveId": "A_TANG_V2_M027",
    "layerOrder": 20,
    "exclusiveGroup": "blush",
    "intro": "大片浓红晕染，似酒后泛红"
  },
  {
    "id": "TANG_V2_M062",
    "databaseId": "TANG_V2_M062",
    "name": "额黄",
    "category": "foreheadYellow",
    "assetPath": "assets/tang/makeup/额黄/额黄1.png",
    "archiveId": "A_TANG_V2_M062",
    "layerOrder": 30,
    "exclusiveGroup": "foreheadYellow",
    "intro": "额部涂黄的数字示意，沿用已确认的额黄造型。论文第67页还讨论额部与两颊施黄粉；此互动只表示额部涂黄，非两颊黄妆的复原。"
  },
  {
    "id": "TANG_V2_M008",
    "databaseId": "TANG_V2_M008",
    "name": "初唐 · 柳叶眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/初唐_柳叶眉.png",
    "archiveId": "A_TANG_V2_M008",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "细长、两端渐尖",
    "period": "初唐"
  },
  {
    "id": "TANG_V2_M009",
    "databaseId": "TANG_V2_M009",
    "name": "初唐 · 月眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/初唐_月眉.png",
    "archiveId": "A_TANG_V2_M009",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "弯如月形，较柳叶眉宽",
    "period": "初唐"
  },
  {
    "id": "TANG_V2_M010",
    "databaseId": "TANG_V2_M010",
    "name": "短细平眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/初唐_短细平眉.png",
    "archiveId": "A_TANG_V2_M010",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "短细且平直",
    "period": "初唐"
  },
  {
    "id": "TANG_V2_M011",
    "databaseId": "TANG_V2_M011",
    "name": "倒八字眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/初唐_倒八字眉.png",
    "archiveId": "A_TANG_V2_M011",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "眉尾上斜，区别于低颦八字眉",
    "period": "初唐"
  },
  {
    "id": "TANG_V2_M012",
    "databaseId": "TANG_V2_M012",
    "name": "粗弯眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/初唐_粗弯眉.png",
    "archiveId": "A_TANG_V2_M012",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "宽而弯曲",
    "period": "初唐"
  },
  {
    "id": "TANG_V2_M013",
    "databaseId": "TANG_V2_M013",
    "name": "翘尾细眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/初唐_翘尾细眉.png",
    "archiveId": "A_TANG_V2_M013",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "细眉尾端上翘",
    "period": "初唐"
  },
  {
    "id": "TANG_V2_M028",
    "databaseId": "TANG_V2_M028",
    "name": "近心眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/武周前后_近心眉.png",
    "archiveId": "A_TANG_V2_M028",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "浓密粗阔、眉头靠近",
    "period": "武周前后"
  },
  {
    "id": "TANG_V2_M029",
    "databaseId": "TANG_V2_M029",
    "name": "远心眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/武周前后_远心眉.png",
    "archiveId": "A_TANG_V2_M029",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "中段宽厚、眉梢渐尖",
    "period": "武周前后"
  },
  {
    "id": "TANG_V2_M030",
    "databaseId": "TANG_V2_M030",
    "name": "上挑阔眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/武周前后_上挑阔眉.png",
    "archiveId": "A_TANG_V2_M030",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "眉头尖、眉梢宽而上挑",
    "period": "武周前后"
  },
  {
    "id": "TANG_V2_M031",
    "databaseId": "TANG_V2_M031",
    "name": "分梢上翘眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/武周前后_分梢上翘眉.png",
    "archiveId": "A_TANG_V2_M031",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "眉梢上挑且分梢",
    "period": "武周前后"
  },
  {
    "id": "TANG_V2_M032",
    "databaseId": "TANG_V2_M032",
    "name": "勾头翘尾眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/武周前后_勾头翘尾眉.png",
    "archiveId": "A_TANG_V2_M032",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "眉头圆而下勾，眉尾向上",
    "period": "武周前后"
  },
  {
    "id": "TANG_V2_M033",
    "databaseId": "TANG_V2_M033",
    "name": "双尖阔眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/武周前后_双尖阔眉.png",
    "archiveId": "A_TANG_V2_M033",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "两端尖、中段浓阔",
    "period": "武周前后"
  },
  {
    "id": "TANG_V2_M034",
    "databaseId": "TANG_V2_M034",
    "name": "头尾分梢眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/武周前后_头尾分梢眉.png",
    "archiveId": "A_TANG_V2_M034",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "两端较宽并分梢",
    "period": "武周前后"
  },
  {
    "id": "TANG_V2_M008__2",
    "databaseId": "TANG_V2_M008",
    "name": "盛唐 · 柳叶眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/盛唐_柳叶眉.png",
    "archiveId": "A_TANG_V2_M008",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "细长、两端渐尖",
    "period": "盛唐"
  },
  {
    "id": "TANG_V2_M009__2",
    "databaseId": "TANG_V2_M009",
    "name": "盛唐 · 月眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/盛唐_月眉.png",
    "archiveId": "A_TANG_V2_M009",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "弯如月形，较柳叶眉宽",
    "period": "盛唐"
  },
  {
    "id": "TANG_V2_M046",
    "databaseId": "TANG_V2_M046",
    "name": "桂叶眉1",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/盛唐_桂叶眉1.png",
    "archiveId": "A_TANG_V2_M046",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "短阔浓厚，近叶形，中唐可作圆厚变体",
    "period": "盛唐"
  },
  {
    "id": "TANG_V2_M047",
    "databaseId": "TANG_V2_M047",
    "name": "细长蛾眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/盛唐_细长蛾眉.png",
    "archiveId": "A_TANG_V2_M047",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "细长弯曲，形似蛾须",
    "period": "盛唐"
  },
  {
    "id": "TANG_V2_M048",
    "databaseId": "TANG_V2_M048",
    "name": "远山眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/盛唐_远山眉.png",
    "archiveId": "A_TANG_V2_M048",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "淡色平缓、如远山横卧",
    "period": "盛唐"
  },
  {
    "id": "TANG_V2_M008__3",
    "databaseId": "TANG_V2_M008",
    "name": "中唐 · 柳叶眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/中唐_柳叶眉.png",
    "archiveId": "A_TANG_V2_M008",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "细长、两端渐尖",
    "period": "中唐"
  },
  {
    "id": "TANG_V2_M058",
    "databaseId": "TANG_V2_M058",
    "name": "桂叶眉2",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/中唐_桂叶眉2.png",
    "archiveId": "A_TANG_V2_M046",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "短阔圆润，有浓淡层次",
    "period": "中唐"
  },
  {
    "id": "TANG_V2_M059",
    "databaseId": "TANG_V2_M059",
    "name": "中唐 · 八字低眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/中唐_八字低眉.png",
    "archiveId": "A_TANG_V2_M059",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "眉头高、眉尾下倾，晚唐更近八字",
    "period": "中唐"
  },
  {
    "id": "TANG_V2_M008__4",
    "databaseId": "TANG_V2_M008",
    "name": "晚唐 · 柳叶眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/晚唐_柳叶眉.png",
    "archiveId": "A_TANG_V2_M008",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "细长、两端渐尖",
    "period": "晚唐"
  },
  {
    "id": "TANG_V2_M059__2",
    "databaseId": "TANG_V2_M059",
    "name": "晚唐 · 八字低眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/晚唐_八字低眉.png",
    "archiveId": "A_TANG_V2_M059",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "眉头高、眉尾下倾，晚唐更近八字",
    "period": "晚唐"
  },
  {
    "id": "TANG_V2_M067",
    "databaseId": "TANG_V2_M067",
    "name": "粗阔长眉",
    "category": "eyebrow",
    "assetPath": "assets/tang/makeup/眉妆/晚唐_粗阔长眉.png",
    "archiveId": "A_TANG_V2_M067",
    "layerOrder": 40,
    "exclusiveGroup": "eyebrow",
    "intro": "宽且长的眉形",
    "period": "晚唐"
  },
  {
    "id": "TANG_V2_M014",
    "databaseId": "TANG_V2_M014",
    "name": "凤梢1",
    "category": "eye",
    "assetPath": "assets/tang/makeup/眼妆/凤梢1.png",
    "archiveId": "A_TANG_V2_M014",
    "layerOrder": 45,
    "exclusiveGroup": "eye",
    "intro": "黑色上眼线向外上方延长"
  },
  {
    "id": "TANG_V2_M015",
    "databaseId": "TANG_V2_M015",
    "name": "凤梢2",
    "category": "eye",
    "assetPath": "assets/tang/makeup/眼妆/凤梢2.png",
    "archiveId": "A_TANG_V2_M014",
    "layerOrder": 45,
    "exclusiveGroup": "eye",
    "intro": "眼尾弯曲微翘"
  },
  {
    "id": "TANG_V2_M016",
    "databaseId": "TANG_V2_M016",
    "name": "眼妆1",
    "category": "eye",
    "assetPath": "assets/tang/makeup/眼妆/眼妆1.png",
    "archiveId": "A_TANG_V2_M016",
    "layerOrder": 45,
    "exclusiveGroup": "eye",
    "intro": "眼睛上下染绯红"
  },
  {
    "id": "TANG_V2_M035",
    "databaseId": "TANG_V2_M035",
    "name": "凤梢3",
    "category": "eye",
    "assetPath": "assets/tang/makeup/眼妆/凤梢3.png",
    "archiveId": "A_TANG_V2_M014",
    "layerOrder": 45,
    "exclusiveGroup": "eye",
    "intro": "眉下白线与深色眼线对比，眼皮淡红渐白"
  },
  {
    "id": "TANG_V2_M050",
    "databaseId": "TANG_V2_M050",
    "name": "眼妆2",
    "category": "eye",
    "assetPath": "assets/tang/makeup/眼妆/眼妆2.png",
    "archiveId": "A_TANG_V2_M016",
    "layerOrder": 45,
    "exclusiveGroup": "eye",
    "intro": "眼周大面积淡紫或红色"
  },
  {
    "id": "TANG_V2_M018",
    "databaseId": "TANG_V2_M018",
    "name": "初唐 · 唇妆1",
    "category": "lip",
    "assetPath": "assets/tang/makeup/唇妆/素颜/初唐_唇妆1.png",
    "archiveId": "A_TANG_V2_M017",
    "layerOrder": 50,
    "exclusiveGroup": "lip",
    "intro": "执失奉节墓（658年）壁画女子在唇部只点一个红色圆点，不画满原唇。",
    "variants": {
      "bare": "assets/tang/makeup/唇妆/素颜/初唐_唇妆1.png",
      "powder": "assets/tang/makeup/唇妆/白粉/初唐_唇妆1.png"
    }
  },
  {
    "id": "TANG_V2_M036",
    "databaseId": "TANG_V2_M036",
    "name": "武周 · 唇妆1",
    "category": "lip",
    "assetPath": "assets/tang/makeup/唇妆/素颜/武周_唇妆1.png",
    "archiveId": "A_TANG_V2_M017",
    "layerOrder": 50,
    "exclusiveGroup": "lip",
    "intro": "图3-38《舞乐屏风图》：上唇两个小峰，下唇为圆弧，两侧略描红角，整体如花朵。",
    "variants": {
      "bare": "assets/tang/makeup/唇妆/素颜/武周_唇妆1.png",
      "powder": "assets/tang/makeup/唇妆/白粉/武周_唇妆1.png"
    }
  },
  {
    "id": "TANG_V2_M037",
    "databaseId": "TANG_V2_M037",
    "name": "武周 · 唇妆2",
    "category": "lip",
    "assetPath": "assets/tang/makeup/唇妆/素颜/武周_唇妆2.png",
    "archiveId": "A_TANG_V2_M017",
    "layerOrder": 50,
    "exclusiveGroup": "lip",
    "intro": "图3-39《弈棋仕女图》：上下两唇呈娇小花瓣形；孟可第14页亦称类似造型为蝴蝶唇。",
    "variants": {
      "bare": "assets/tang/makeup/唇妆/素颜/武周_唇妆2.png",
      "powder": "assets/tang/makeup/唇妆/白粉/武周_唇妆2.png"
    }
  },
  {
    "id": "TANG_V2_M051",
    "databaseId": "TANG_V2_M051",
    "name": "盛唐 · 唇妆1",
    "category": "lip",
    "assetPath": "assets/tang/makeup/唇妆/素颜/盛唐_唇妆1.png",
    "archiveId": "A_TANG_V2_M051",
    "layerOrder": 50,
    "exclusiveGroup": "lip",
    "intro": "朱圆圆论文第60页图3-61从左至右第1个手绘典型唇形。按图形重新绘制；编号仅用于互动识别，原论文未逐个命名。",
    "variants": {
      "bare": "assets/tang/makeup/唇妆/素颜/盛唐_唇妆1.png",
      "powder": "assets/tang/makeup/唇妆/白粉/盛唐_唇妆1.png"
    }
  },
  {
    "id": "TANG_V2_M052",
    "databaseId": "TANG_V2_M052",
    "name": "盛唐 · 唇妆2",
    "category": "lip",
    "assetPath": "assets/tang/makeup/唇妆/素颜/盛唐_唇妆2.png",
    "archiveId": "A_TANG_V2_M051",
    "layerOrder": 50,
    "exclusiveGroup": "lip",
    "intro": "朱圆圆论文第60页图3-61从左至右第2个手绘典型唇形。按图形重新绘制；编号仅用于互动识别，原论文未逐个命名。",
    "variants": {
      "bare": "assets/tang/makeup/唇妆/素颜/盛唐_唇妆2.png",
      "powder": "assets/tang/makeup/唇妆/白粉/盛唐_唇妆2.png"
    }
  },
  {
    "id": "TANG_V2_M053",
    "databaseId": "TANG_V2_M053",
    "name": "盛唐 · 唇妆3",
    "category": "lip",
    "assetPath": "assets/tang/makeup/唇妆/素颜/盛唐_唇妆3.png",
    "archiveId": "A_TANG_V2_M051",
    "layerOrder": 50,
    "exclusiveGroup": "lip",
    "intro": "朱圆圆论文第60页图3-61从左至右第3个手绘典型唇形。按图形重新绘制；编号仅用于互动识别，原论文未逐个命名。",
    "variants": {
      "bare": "assets/tang/makeup/唇妆/素颜/盛唐_唇妆3.png",
      "powder": "assets/tang/makeup/唇妆/白粉/盛唐_唇妆3.png"
    }
  },
  {
    "id": "TANG_V2_M054",
    "databaseId": "TANG_V2_M054",
    "name": "盛唐 · 唇妆4",
    "category": "lip",
    "assetPath": "assets/tang/makeup/唇妆/素颜/盛唐_唇妆4.png",
    "archiveId": "A_TANG_V2_M051",
    "layerOrder": 50,
    "exclusiveGroup": "lip",
    "intro": "朱圆圆论文第60页图3-61从左至右第4个手绘典型唇形。按图形重新绘制；编号仅用于互动识别，原论文未逐个命名。",
    "variants": {
      "bare": "assets/tang/makeup/唇妆/素颜/盛唐_唇妆4.png",
      "powder": "assets/tang/makeup/唇妆/白粉/盛唐_唇妆4.png"
    }
  },
  {
    "id": "TANG_V2_M060",
    "databaseId": "TANG_V2_M060",
    "name": "乌膏唇",
    "category": "lip",
    "assetPath": "assets/tang/makeup/唇妆/素颜/中晚唐_乌膏唇.png",
    "archiveId": "A_TANG_V2_M060",
    "layerOrder": 50,
    "exclusiveGroup": "lip",
    "intro": "白居易《时世妆》记乌膏注唇唇似泥。乌膏唇为深暗近黑的唇色，非固定唇形；互动仅复用已验收唇形作色彩示意，不能声称为某件史料的准确色相或轮廓。",
    "variants": {
      "bare": "assets/tang/makeup/唇妆/素颜/中晚唐_乌膏唇.png",
      "powder": "assets/tang/makeup/唇妆/白粉/中晚唐_乌膏唇.png"
    }
  },
  {
    "id": "TANG_V2_M019",
    "databaseId": "TANG_V2_M019",
    "name": "花钿1",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿1.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "眉间单一小圆点"
  },
  {
    "id": "TANG_V2_M020",
    "databaseId": "TANG_V2_M020",
    "name": "花钿2",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿2.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "额间水滴状图案"
  },
  {
    "id": "TANG_V2_M021",
    "databaseId": "TANG_V2_M021",
    "name": "花钿3",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿3.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "扇面形纹样"
  },
  {
    "id": "TANG_V2_M022",
    "databaseId": "TANG_V2_M022",
    "name": "花钿4",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿4.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "盛开花朵状纹样"
  },
  {
    "id": "TANG_V2_M038",
    "databaseId": "TANG_V2_M038",
    "name": "花钿5",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿5.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "蓝色桃形内饰黄心红瓣小花"
  },
  {
    "id": "TANG_V2_M039",
    "databaseId": "TANG_V2_M039",
    "name": "花钿6",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿6.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "三瓣式黄红渐染花钿，中央与两侧花瓣相连；为定稿数字设计，不是原史料同心圆的精确复原。"
  },
  {
    "id": "TANG_V2_M040",
    "databaseId": "TANG_V2_M040",
    "name": "花钿7",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿7.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "褐红双凤相对的简化形"
  },
  {
    "id": "TANG_V2_M041",
    "databaseId": "TANG_V2_M041",
    "name": "花钿8",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿8.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "类似羽毛的细长纹样"
  },
  {
    "id": "TANG_V2_M056",
    "databaseId": "TANG_V2_M056",
    "name": "花钿9",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿9.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "花瓣形小额饰"
  },
  {
    "id": "TANG_V2_M064",
    "databaseId": "TANG_V2_M064",
    "name": "花钿10",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿10.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "金黄色额间花饰"
  },
  {
    "id": "TANG_V2_M073",
    "databaseId": "TANG_V2_M073",
    "name": "花钿11",
    "category": "huadian",
    "assetPath": "assets/tang/makeup/花钿/花钿11.png",
    "archiveId": "A_TANG_V2_M019",
    "layerOrder": 60,
    "exclusiveGroup": "huadian",
    "intro": "四瓣花形"
  },
  {
    "id": "TANG_V2_M023",
    "databaseId": "TANG_V2_M023",
    "name": "面靥1",
    "category": "mianye",
    "assetPath": "assets/tang/makeup/面靥/面靥1.png",
    "archiveId": "A_TANG_V2_M023",
    "layerOrder": 62,
    "exclusiveGroup": "mianye",
    "intro": "两颊各点小圆"
  },
  {
    "id": "TANG_V2_M024",
    "databaseId": "TANG_V2_M024",
    "name": "斜红1",
    "category": "xiehong",
    "assetPath": "assets/tang/makeup/斜红/斜红1.png",
    "archiveId": "A_TANG_V2_M024",
    "layerOrder": 64,
    "exclusiveGroup": "xiehong",
    "intro": "眼角外侧各绘月牙形红纹"
  },
  {
    "id": "TANG_V2_M043",
    "databaseId": "TANG_V2_M043",
    "name": "斜红2",
    "category": "xiehong",
    "assetPath": "assets/tang/makeup/斜红/斜红2.png",
    "archiveId": "A_TANG_V2_M024",
    "layerOrder": 64,
    "exclusiveGroup": "xiehong",
    "intro": "眼角外侧竖直胭脂红卷云纹。《伏羲女娲图》为神话图像；论文正文称卷云状斜红，图注称花钿。现有竖直双侧卷云纹为参考性数字设计，不等同原图精确复原，世俗应用未证实。"
  },
  {
    "id": "TANG_V2_M088",
    "databaseId": "TANG_V2_M088",
    "name": "步摇01",
    "category": "buyao",
    "assetPath": "assets/tang/makeup/发饰/步摇01.png",
    "archiveId": "A_TANG_V2_M088",
    "layerOrder": 70,
    "exclusiveGroup": "buyao",
    "intro": "参考唐代同类器物形制的数字设计；具体实物对应待核。",
    "positionKey": "步摇01"
  },
  {
    "id": "TANG_V2_M103",
    "databaseId": "TANG_V2_M103",
    "name": "步摇02",
    "category": "buyao",
    "assetPath": "assets/tang/makeup/发饰/步摇02.png",
    "archiveId": "A_TANG_V2_M088",
    "layerOrder": 70,
    "exclusiveGroup": "buyao",
    "intro": "参考唐代同类器物形制的数字设计；具体实物对应待核。",
    "positionKey": "步摇02"
  },
  {
    "id": "TANG_V2_M095",
    "databaseId": "TANG_V2_M095",
    "name": "玉簪",
    "category": "hairpin",
    "assetPath": "assets/tang/makeup/发饰/玉簪.png",
    "archiveId": "A_TANG_V2_M087",
    "layerOrder": 72,
    "exclusiveGroup": "hairpin",
    "intro": "参考玉镂雕丹凤纹簪等资料的数字设计；簪身为解释性复原。",
    "positionKey": "玉簪"
  },
  {
    "id": "TANG_V2_M106",
    "databaseId": "TANG_V2_M106",
    "name": "簪钗01",
    "category": "hairpin",
    "assetPath": "assets/tang/makeup/发饰/簪钗01.png",
    "archiveId": "A_TANG_V2_M087",
    "layerOrder": 72,
    "exclusiveGroup": "hairpin",
    "intro": "参考同类唐代簪钗形制的数字设计；非特定器物复制。",
    "positionKey": "簪钗01"
  },
  {
    "id": "TANG_V2_M093",
    "databaseId": "TANG_V2_M093",
    "name": "簪钗02",
    "category": "hairpin",
    "assetPath": "assets/tang/makeup/发饰/簪钗02.png",
    "archiveId": "A_TANG_V2_M093",
    "layerOrder": 72,
    "exclusiveGroup": "hairpin",
    "intro": "参考同类唐代簪钗形制的数字设计；非特定器物复制。",
    "positionKey": "簪钗02"
  },
  {
    "id": "TANG_V2_M107",
    "databaseId": "TANG_V2_M107",
    "name": "簪钗03",
    "category": "hairpin",
    "assetPath": "assets/tang/makeup/发饰/簪钗03.png",
    "archiveId": "A_TANG_V2_M093",
    "layerOrder": 72,
    "exclusiveGroup": "hairpin",
    "intro": "参考同类唐代簪钗形制的数字设计；非特定器物复制。",
    "positionKey": "簪钗03"
  },
  {
    "id": "TANG_V2_M108",
    "databaseId": "TANG_V2_M108",
    "name": "簪钗04",
    "category": "hairpin",
    "assetPath": "assets/tang/makeup/发饰/簪钗04.png",
    "archiveId": "A_TANG_V2_M087",
    "layerOrder": 72,
    "exclusiveGroup": "hairpin",
    "intro": "参考同类唐代簪钗形制的数字设计；非特定器物复制。",
    "positionKey": "簪钗04"
  },
  {
    "id": "TANG_V2_M109",
    "databaseId": "TANG_V2_M109",
    "name": "簪钗05",
    "category": "hairpin",
    "assetPath": "assets/tang/makeup/发饰/簪钗05.png",
    "archiveId": "A_TANG_V2_M087",
    "layerOrder": 72,
    "exclusiveGroup": "hairpin",
    "intro": "参考同类唐代簪钗形制的数字设计；非特定器物复制。",
    "positionKey": "簪钗05"
  },
  {
    "id": "TANG_V2_M110",
    "databaseId": "TANG_V2_M110",
    "name": "簪钗06",
    "category": "hairpin",
    "assetPath": "assets/tang/makeup/发饰/簪钗06.png",
    "archiveId": "A_TANG_V2_M093",
    "layerOrder": 72,
    "exclusiveGroup": "hairpin",
    "intro": "参考同类唐代簪钗形制的数字设计；非特定器物复制。",
    "positionKey": "簪钗06"
  },
  {
    "id": "TANG_V2_M077",
    "databaseId": "TANG_V2_M077",
    "name": "半翻髻",
    "category": "hair",
    "assetPath": "assets/tang/makeup/发髻/半翻髻.png",
    "archiveId": "A_TANG_V2_M077",
    "layerOrder": 80,
    "exclusiveGroup": "hair",
    "intro": "发束顶部向下半翻",
    "positionKey": "半翻髻"
  },
  {
    "id": "TANG_V2_M080",
    "databaseId": "TANG_V2_M080",
    "name": "惊鸿髻",
    "category": "hair",
    "assetPath": "assets/tang/makeup/发髻/惊鸿髻.png",
    "archiveId": "A_TANG_V2_M080",
    "layerOrder": 80,
    "exclusiveGroup": "hair",
    "intro": "两股发绾如飞鸟展翅",
    "positionKey": "惊鸿髻"
  },
  {
    "id": "TANG_V2_M083",
    "databaseId": "TANG_V2_M083",
    "name": "双鬟望仙髻",
    "category": "hair",
    "assetPath": "assets/tang/makeup/发髻/双鬟望仙髻.png",
    "archiveId": "A_TANG_V2_M083",
    "layerOrder": 80,
    "exclusiveGroup": "hair",
    "intro": "左右分股，系于头顶后分别结鬟",
    "positionKey": "双鬟望仙髻"
  },
  {
    "id": "TANG_V2_M084",
    "databaseId": "TANG_V2_M084",
    "name": "堕马髻",
    "category": "hair",
    "assetPath": "assets/tang/makeup/发髻/堕马髻.png",
    "archiveId": "A_TANG_V2_M084",
    "layerOrder": 80,
    "exclusiveGroup": "hair",
    "intro": "髻向一侧倾斜",
    "positionKey": "堕马髻"
  },
  {
    "id": "TANG_V2_M097",
    "databaseId": "TANG_V2_M097",
    "name": "宝髻",
    "category": "hair",
    "assetPath": "assets/tang/makeup/发髻/宝髻.png",
    "archiveId": "A_TANG_V2_M097",
    "layerOrder": 80,
    "exclusiveGroup": "hair",
    "intro": "发盘成元宝形，常配饰物",
    "positionKey": "宝髻"
  },
  {
    "id": "TANG_V2_M096",
    "databaseId": "TANG_V2_M096",
    "name": "峨髻",
    "category": "hair",
    "assetPath": "assets/tang/makeup/发髻/峨髻.png",
    "archiveId": "A_TANG_V2_M096",
    "layerOrder": 80,
    "exclusiveGroup": "hair",
    "intro": "发髻高耸，参考画中高髻轮廓",
    "positionKey": "峨髻"
  },
  {
    "id": "TANG_V2_M085",
    "databaseId": "TANG_V2_M085",
    "name": "抛家髻",
    "category": "hair",
    "assetPath": "assets/tang/makeup/发髻/抛家髻.png",
    "archiveId": "A_TANG_V2_M085",
    "layerOrder": 80,
    "exclusiveGroup": "hair",
    "intro": "《新唐书·五行志》记唐末妇人梳发两鬓抱面，状如椎髻，谓抛家髻；《宫乐图》为孟可图像参考。中唐椎髻不直接等同抛家髻。",
    "positionKey": "抛家髻"
  },
  {
    "id": "TANG_V2_M092",
    "databaseId": "TANG_V2_M092",
    "name": "簪花01",
    "category": "flower",
    "assetPath": "assets/tang/makeup/发饰/簪花01.png",
    "archiveId": "A_TANG_V2_M092",
    "layerOrder": 90,
    "exclusiveGroup": "flower",
    "intro": "造型取自《簪花仕女图》全卷从左至右第1位较大仕女的头顶花饰。以图像形态为参考进行数字复原；花种及画作断代不作定论。",
    "positionKey": "簪花01"
  },
  {
    "id": "TANG_V2_M100",
    "databaseId": "TANG_V2_M100",
    "name": "簪花02",
    "category": "flower",
    "assetPath": "assets/tang/makeup/发饰/簪花02.png",
    "archiveId": "A_TANG_V2_M092",
    "layerOrder": 90,
    "exclusiveGroup": "flower",
    "intro": "造型取自《簪花仕女图》全卷从左至右第3位较大仕女的头顶花饰。以图像形态为参考进行数字复原；花种及画作断代不作定论。",
    "positionKey": "簪花02"
  },
  {
    "id": "TANG_V2_M101",
    "databaseId": "TANG_V2_M101",
    "name": "簪花03",
    "category": "flower",
    "assetPath": "assets/tang/makeup/发饰/簪花03.png",
    "archiveId": "A_TANG_V2_M092",
    "layerOrder": 90,
    "exclusiveGroup": "flower",
    "intro": "造型取自《簪花仕女图》全卷从左至右第5位较大仕女的头顶花饰。以图像形态为参考进行数字复原；花种及画作断代不作定论。",
    "positionKey": "簪花03"
  },
  {
    "id": "TANG_V2_M102",
    "databaseId": "TANG_V2_M102",
    "name": "簪花04",
    "category": "flower",
    "assetPath": "assets/tang/makeup/发饰/簪花04.png",
    "archiveId": "A_TANG_V2_M092",
    "layerOrder": 90,
    "exclusiveGroup": "flower",
    "intro": "造型取自《簪花仕女图》全卷从左至右第6位较大仕女的头顶花饰。以图像形态为参考进行数字复原；花种及画作断代不作定论。",
    "positionKey": "簪花04"
  },
  {
    "id": "TANG_V2_M094",
    "databaseId": "TANG_V2_M094",
    "name": "玉背角篦·正插",
    "category": "comb",
    "assetPath": "assets/tang/makeup/发饰/玉背角篦·正插.png",
    "archiveId": "A_TANG_V2_M089",
    "layerOrder": 92,
    "exclusiveGroup": "comb",
    "intro": "参考水邱氏墓玉背角篦的数字设计；正插佩戴。",
    "positionKey": "玉背角篦·正插"
  },
  {
    "id": "TANG_V2_M105",
    "databaseId": "TANG_V2_M105",
    "name": "玉背角篦·倒插",
    "category": "comb",
    "assetPath": "assets/tang/makeup/发饰/玉背角篦·倒插.png",
    "archiveId": "A_TANG_V2_M089",
    "layerOrder": 92,
    "exclusiveGroup": "comb",
    "intro": "同一玉背角篦素材倒插；佩戴参数独立。",
    "positionKey": "玉背角篦·倒插"
  },
  {
    "id": "TANG_V2_M089",
    "databaseId": "TANG_V2_M089",
    "name": "梳背01",
    "category": "comb",
    "assetPath": "assets/tang/makeup/发饰/梳背01.png",
    "archiveId": "A_TANG_V2_M089",
    "layerOrder": 92,
    "exclusiveGroup": "comb",
    "intro": "参考唐代同类器物形制的数字设计；具体实物对应待核。",
    "positionKey": "梳背01"
  },
  {
    "id": "TANG_V2_M104",
    "databaseId": "TANG_V2_M104",
    "name": "梳背02",
    "category": "comb",
    "assetPath": "assets/tang/makeup/发饰/梳背02.png",
    "archiveId": "A_TANG_V2_M089",
    "layerOrder": 92,
    "exclusiveGroup": "comb",
    "intro": "参考唐代同类器物形制的数字设计；具体实物对应待核。",
    "positionKey": "梳背02"
  }
];

const makeupById = new Map(tangMakeups.map((m) => [m.id, m]));

const makeupByCategory = tangMakeups.reduce((acc, m) => {
  (acc[m.category] ||= []).push(m);
  return acc;
}, {});

/** 某一分组当前选中的妆容对象（含 toggle 型分组） */
function selectedOfCategory(state, category) {
  const group = makeupGroups[category];
  if (!group) return null;
  const v = state[group.stateKey];
  if (!v || v === true || v === 'bare') return null;
  return makeupById.get(v) || null;
}

/** 所有坐标均为原人物像素。发髻尺寸已烘焙；发饰使用用户确认的中心点及遮挡。 */
function resolveLayers(state) {
  const base = makeupById.get(state.base === 'powder' ? 'TANG_M006' : 'TANG_M007');
  const layers = [{key:'base',src:base.assetPath,z:10}];
  const hair = makeupById.get(state.hair);
  for (const key of ['blush','foreheadYellow','eyebrow','eye','lip','huadian','mianye','xiehong','hair','flower','comb','buyao','hairpin']) {
    const option = makeupById.get(state[key]);
    if (!option) continue;
    const layer={key,src:option.variants?.[state.base] || option.assetPath,z:option.layerOrder};
    if (key==='hair') {
      const p=hairPlacement[option.positionKey];
      Object.assign(layer,{x:p.x,y:p.y,w:p.width,h:p.height});
    } else if (['flower','comb','buyao','hairpin'].includes(key)) {
      if (!hair) continue;
      const n=option.positionKey,p=accessoryPlacement[hair.positionKey+' / '+n],m=accessoryMeta[n];
      if (!p || p.hide) continue;
      // CSS clip-path cuts the same original-source side as the adjustment panel, before rotation.
      const right=key==='hairpin'||key==='buyao';
      Object.assign(layer,{x:p.x-m.width/2,y:p.y-m.height/2,w:m.width,h:m.height,
        transform:`rotate(${p.rotation}deg) scale(${p.scale})`,
        clipPath:right?`inset(0 ${p.crop}% 0 0)`:`inset(0 0 ${p.crop}% 0)`,
        opacity:p.opacity/100,z:p.behind?(key==='buyao'?70:key==='hairpin'?72:key==='flower'?74:76):(key==='buyao'?86:key==='hairpin'?88:key==='flower'?90:92)});
    }
    layers.push(layer);
  }
  return layers.sort((a,b)=>a.z-b.z);
}

/** 缩略图裁切参数：把 1199×1312 图层中真正有内容的部分放进小预览框 */
function thumbTransform(assetPath, box) {
  // tangAssetMeta 的键相对 assets/tang/，这里做一次归一化，兼容带前缀的路径
  const key = String(assetPath)
    .replace(/^\.?\//, '')
    .replace(/^assets\/tang\//, '');
  const meta = tangAssetMeta[key];
  if (!meta || !meta.bbox) return null;
  const { bbox } = meta;
  const k = Math.min(box.w / bbox.w, box.h / bbox.h);
  const tx = (box.w - bbox.w * k) / 2 - bbox.x0 * k;
  const ty = (box.h - bbox.h * k) / 2 - bbox.y0 * k;
  return { k, tx, ty, meta };
}

return {makeupGroups,tangMakeups,makeupById,makeupByCategory,selectedOfCategory,resolveLayers,thumbTransform};
},
"src/data/tangAssetMeta.js":function(require){
const tangAssetMeta = {
  "portrait/bare.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 0,
      "y0": 196,
      "x1": 1198,
      "y1": 1311,
      "w": 1199,
      "h": 1116
    }
  },
  "portrait/powder.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 0,
      "y0": 196,
      "x1": 1198,
      "y1": 1311,
      "w": 1199,
      "h": 1116
    }
  },
  "makeup/花钿/花钿4.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 587,
      "y0": 375,
      "x1": 654,
      "y1": 426,
      "w": 68,
      "h": 52
    }
  },
  "makeup/花钿/花钿2.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 606,
      "y0": 374,
      "x1": 636,
      "y1": 428,
      "w": 31,
      "h": 55
    }
  },
  "makeup/花钿/花钿11.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 588,
      "y0": 370,
      "x1": 652,
      "y1": 430,
      "w": 65,
      "h": 61
    }
  },
  "makeup/花钿/花钿10.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 585,
      "y0": 368,
      "x1": 655,
      "y1": 432,
      "w": 71,
      "h": 65
    }
  },
  "makeup/花钿/花钿7.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 567,
      "y0": 373,
      "x1": 674,
      "y1": 428,
      "w": 108,
      "h": 56
    }
  },
  "makeup/花钿/花钿3.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 584,
      "y0": 376,
      "x1": 658,
      "y1": 424,
      "w": 75,
      "h": 49
    }
  },
  "makeup/花钿/花钿5.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 578,
      "y0": 375,
      "x1": 663,
      "y1": 427,
      "w": 86,
      "h": 53
    }
  },
  "makeup/花钿/花钿9.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 588,
      "y0": 372,
      "x1": 652,
      "y1": 430,
      "w": 65,
      "h": 59
    }
  },
  "makeup/花钿/花钿6.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 584,
      "y0": 379,
      "x1": 658,
      "y1": 422,
      "w": 75,
      "h": 44
    }
  },
  "makeup/花钿/花钿8.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 585,
      "y0": 376,
      "x1": 656,
      "y1": 425,
      "w": 72,
      "h": 50
    }
  },
  "makeup/花钿/花钿1.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 610,
      "y0": 390,
      "x1": 632,
      "y1": 411,
      "w": 23,
      "h": 22
    }
  },
  "makeup/发髻/峨髻.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 365,
      "y0": 29,
      "x1": 861,
      "y1": 509,
      "w": 497,
      "h": 481
    }
  },
  "makeup/发髻/堕马髻.png": {
    "w": 1199,
    "h": 1427,
    "bbox": {
      "x0": 328,
      "y0": 66,
      "x1": 1003,
      "y1": 750,
      "w": 676,
      "h": 685
    }
  },
  "makeup/发髻/抛家髻.png": {
    "w": 1199,
    "h": 1422,
    "bbox": {
      "x0": 329,
      "y0": 91,
      "x1": 972,
      "y1": 788,
      "w": 644,
      "h": 698
    }
  },
  "makeup/发髻/半翻髻.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 363,
      "y0": 25,
      "x1": 865,
      "y1": 513,
      "w": 503,
      "h": 489
    }
  },
  "makeup/发髻/双鬟望仙髻.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 270,
      "y0": 69,
      "x1": 954,
      "y1": 536,
      "w": 685,
      "h": 468
    }
  },
  "makeup/发髻/惊鸿髻.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 385,
      "y0": 53,
      "x1": 828,
      "y1": 643,
      "w": 444,
      "h": 591
    }
  },
  "makeup/发髻/宝髻.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 385,
      "y0": 82,
      "x1": 828,
      "y1": 643,
      "w": 444,
      "h": 562
    }
  },
  "makeup/眉妆/中唐_柳叶眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 491,
      "y0": 446,
      "x1": 751,
      "y1": 473,
      "w": 261,
      "h": 28
    }
  },
  "makeup/眉妆/武周前后_头尾分梢眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 485,
      "y0": 442,
      "x1": 757,
      "y1": 460,
      "w": 273,
      "h": 19
    }
  },
  "makeup/眉妆/武周前后_勾头翘尾眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 491,
      "y0": 434,
      "x1": 751,
      "y1": 468,
      "w": 261,
      "h": 35
    }
  },
  "makeup/眉妆/初唐_翘尾细眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 488,
      "y0": 440,
      "x1": 754,
      "y1": 461,
      "w": 267,
      "h": 22
    }
  },
  "makeup/眉妆/盛唐_月眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 480,
      "y0": 438,
      "x1": 757,
      "y1": 464,
      "w": 278,
      "h": 27
    }
  },
  "makeup/眉妆/初唐_短细平眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 499,
      "y0": 447,
      "x1": 743,
      "y1": 453,
      "w": 245,
      "h": 7
    }
  },
  "makeup/眉妆/初唐_粗弯眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 487,
      "y0": 436,
      "x1": 755,
      "y1": 467,
      "w": 269,
      "h": 32
    }
  },
  "makeup/眉妆/盛唐_远山眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 478,
      "y0": 441,
      "x1": 763,
      "y1": 461,
      "w": 286,
      "h": 21
    }
  },
  "makeup/眉妆/晚唐_柳叶眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 487,
      "y0": 434,
      "x1": 755,
      "y1": 466,
      "w": 269,
      "h": 33
    }
  },
  "makeup/眉妆/武周前后_分梢上翘眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 486,
      "y0": 428,
      "x1": 756,
      "y1": 472,
      "w": 271,
      "h": 45
    }
  },
  "makeup/眉妆/初唐_倒八字眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 486,
      "y0": 430,
      "x1": 756,
      "y1": 472,
      "w": 271,
      "h": 43
    }
  },
  "makeup/眉妆/中唐_八字低眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 486,
      "y0": 418,
      "x1": 756,
      "y1": 472,
      "w": 271,
      "h": 55
    }
  },
  "makeup/眉妆/晚唐_粗阔长眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 487,
      "y0": 438,
      "x1": 755,
      "y1": 468,
      "w": 269,
      "h": 31
    }
  },
  "makeup/眉妆/晚唐_八字低眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 491,
      "y0": 431,
      "x1": 751,
      "y1": 456,
      "w": 261,
      "h": 26
    }
  },
  "makeup/眉妆/盛唐_柳叶眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 483,
      "y0": 441,
      "x1": 758,
      "y1": 460,
      "w": 276,
      "h": 20
    }
  },
  "makeup/眉妆/中唐_桂叶眉2.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 541,
      "y0": 426,
      "x1": 701,
      "y1": 467,
      "w": 161,
      "h": 42
    }
  },
  "makeup/眉妆/初唐_柳叶眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 489,
      "y0": 441,
      "x1": 753,
      "y1": 460,
      "w": 265,
      "h": 20
    }
  },
  "makeup/眉妆/盛唐_细长蛾眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 479,
      "y0": 443,
      "x1": 762,
      "y1": 458,
      "w": 284,
      "h": 16
    }
  },
  "makeup/眉妆/盛唐_桂叶眉1.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 520,
      "y0": 436,
      "x1": 721,
      "y1": 461,
      "w": 202,
      "h": 26
    }
  },
  "makeup/眉妆/武周前后_远心眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 485,
      "y0": 435,
      "x1": 757,
      "y1": 467,
      "w": 273,
      "h": 33
    }
  },
  "makeup/眉妆/武周前后_双尖阔眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 485,
      "y0": 438,
      "x1": 757,
      "y1": 464,
      "w": 273,
      "h": 27
    }
  },
  "makeup/眉妆/武周前后_上挑阔眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 485,
      "y0": 435,
      "x1": 757,
      "y1": 466,
      "w": 273,
      "h": 32
    }
  },
  "makeup/眉妆/武周前后_近心眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 490,
      "y0": 434,
      "x1": 752,
      "y1": 467,
      "w": 263,
      "h": 34
    }
  },
  "makeup/眉妆/初唐_月眉.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 491,
      "y0": 434,
      "x1": 751,
      "y1": 465,
      "w": 261,
      "h": 32
    }
  },
  "makeup/额黄/额黄1.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 455,
      "y0": 335,
      "x1": 766,
      "y1": 445,
      "w": 312,
      "h": 111
    }
  },
  "makeup/眼妆/眼妆2.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 460,
      "y0": 459,
      "x1": 767,
      "y1": 539,
      "w": 308,
      "h": 81
    }
  },
  "makeup/眼妆/凤梢1.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 483,
      "y0": 488,
      "x1": 753,
      "y1": 512,
      "w": 271,
      "h": 25
    }
  },
  "makeup/眼妆/凤梢2.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 489,
      "y0": 488,
      "x1": 747,
      "y1": 512,
      "w": 259,
      "h": 25
    }
  },
  "makeup/眼妆/眼妆1.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 477,
      "y0": 469,
      "x1": 753,
      "y1": 535,
      "w": 277,
      "h": 67
    }
  },
  "makeup/眼妆/凤梢3.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 474,
      "y0": 468,
      "x1": 756,
      "y1": 512,
      "w": 283,
      "h": 45
    }
  },
  "makeup/斜红/斜红1.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 466,
      "y0": 500,
      "x1": 768,
      "y1": 570,
      "w": 303,
      "h": 71
    }
  },
  "makeup/斜红/斜红2.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 463,
      "y0": 519,
      "x1": 769,
      "y1": 590,
      "w": 307,
      "h": 72
    }
  },
  "makeup/胭脂/唐代_红妆1.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 456,
      "y0": 333,
      "x1": 785,
      "y1": 715,
      "w": 330,
      "h": 383
    }
  },
  "makeup/胭脂/唐代_圆形红晕妆.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 468,
      "y0": 512,
      "x1": 774,
      "y1": 620,
      "w": 307,
      "h": 109
    }
  },
  "makeup/胭脂/唐代_酒晕妆.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 464,
      "y0": 468,
      "x1": 777,
      "y1": 676,
      "w": 314,
      "h": 209
    }
  },
  "makeup/胭脂/唐代_红妆3.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 467,
      "y0": 460,
      "x1": 776,
      "y1": 665,
      "w": 310,
      "h": 206
    }
  },
  "makeup/胭脂/唐代_红妆4.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 461,
      "y0": 453,
      "x1": 779,
      "y1": 670,
      "w": 319,
      "h": 218
    }
  },
  "makeup/胭脂/唐代_红妆2.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 460,
      "y0": 444,
      "x1": 782,
      "y1": 703,
      "w": 323,
      "h": 260
    }
  },
  "makeup/胭脂/唐代_桃花妆.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 475,
      "y0": 516,
      "x1": 766,
      "y1": 614,
      "w": 292,
      "h": 99
    }
  },
  "makeup/胭脂/唐代_飞霞妆.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 482,
      "y0": 525,
      "x1": 758,
      "y1": 597,
      "w": 277,
      "h": 73
    }
  },
  "makeup/发饰/玉背角篦·倒插.png": {
    "w": 1254,
    "h": 1245,
    "bbox": {
      "x0": 50,
      "y0": 258,
      "x1": 1184,
      "y1": 975,
      "w": 1135,
      "h": 718
    }
  },
  "makeup/发饰/簪钗02.png": {
    "w": 445,
    "h": 78,
    "bbox": {
      "x0": 2,
      "y0": 2,
      "x1": 442,
      "y1": 75,
      "w": 441,
      "h": 74
    }
  },
  "makeup/发饰/梳背01.png": {
    "w": 235,
    "h": 119,
    "bbox": {
      "x0": 0,
      "y0": 0,
      "x1": 234,
      "y1": 118,
      "w": 235,
      "h": 119
    }
  },
  "makeup/发饰/玉背角篦·正插.png": {
    "w": 1254,
    "h": 1245,
    "bbox": {
      "x0": 50,
      "y0": 258,
      "x1": 1184,
      "y1": 975,
      "w": 1135,
      "h": 718
    }
  },
  "makeup/发饰/簪钗04.png": {
    "w": 445,
    "h": 65,
    "bbox": {
      "x0": 2,
      "y0": 2,
      "x1": 442,
      "y1": 62,
      "w": 441,
      "h": 61
    }
  },
  "makeup/发饰/簪钗01.png": {
    "w": 445,
    "h": 80,
    "bbox": {
      "x0": 2,
      "y0": 2,
      "x1": 442,
      "y1": 77,
      "w": 441,
      "h": 76
    }
  },
  "makeup/发饰/簪钗05.png": {
    "w": 445,
    "h": 85,
    "bbox": {
      "x0": 2,
      "y0": 2,
      "x1": 442,
      "y1": 82,
      "w": 441,
      "h": 81
    }
  },
  "makeup/发饰/簪钗03.png": {
    "w": 445,
    "h": 117,
    "bbox": {
      "x0": 2,
      "y0": 2,
      "x1": 442,
      "y1": 114,
      "w": 441,
      "h": 113
    }
  },
  "makeup/发饰/簪花04.png": {
    "w": 400,
    "h": 192,
    "bbox": {
      "x0": 1,
      "y0": 2,
      "x1": 397,
      "y1": 189,
      "w": 397,
      "h": 188
    }
  },
  "makeup/发饰/玉簪.png": {
    "w": 1223,
    "h": 1181,
    "bbox": {
      "x0": 28,
      "y0": 411,
      "x1": 1220,
      "y1": 743,
      "w": 1193,
      "h": 333
    }
  },
  "makeup/发饰/簪花02.png": {
    "w": 347,
    "h": 209,
    "bbox": {
      "x0": 3,
      "y0": 3,
      "x1": 343,
      "y1": 205,
      "w": 341,
      "h": 203
    }
  },
  "makeup/发饰/簪钗06.png": {
    "w": 445,
    "h": 97,
    "bbox": {
      "x0": 2,
      "y0": 2,
      "x1": 442,
      "y1": 94,
      "w": 441,
      "h": 93
    }
  },
  "makeup/发饰/梳背02.png": {
    "w": 230,
    "h": 114,
    "bbox": {
      "x0": 0,
      "y0": 0,
      "x1": 229,
      "y1": 113,
      "w": 230,
      "h": 114
    }
  },
  "makeup/发饰/簪花01.png": {
    "w": 395,
    "h": 213,
    "bbox": {
      "x0": 3,
      "y0": 2,
      "x1": 392,
      "y1": 210,
      "w": 390,
      "h": 209
    }
  },
  "makeup/发饰/步摇02.png": {
    "w": 400,
    "h": 235,
    "bbox": {
      "x0": 3,
      "y0": 3,
      "x1": 397,
      "y1": 231,
      "w": 395,
      "h": 229
    }
  },
  "makeup/发饰/簪花03.png": {
    "w": 365,
    "h": 206,
    "bbox": {
      "x0": 2,
      "y0": 2,
      "x1": 362,
      "y1": 203,
      "w": 361,
      "h": 202
    }
  },
  "makeup/发饰/步摇01.png": {
    "w": 427,
    "h": 191,
    "bbox": {
      "x0": 3,
      "y0": 4,
      "x1": 423,
      "y1": 187,
      "w": 421,
      "h": 184
    }
  },
  "makeup/面靥/面靥1.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 546,
      "y0": 644,
      "x1": 692,
      "y1": 654,
      "w": 147,
      "h": 11
    }
  },
  "makeup/唇妆/白粉/盛唐_唇妆4.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 556,
      "y0": 621,
      "x1": 686,
      "y1": 697,
      "w": 131,
      "h": 77
    }
  },
  "makeup/唇妆/白粉/盛唐_唇妆2.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 556,
      "y0": 621,
      "x1": 686,
      "y1": 697,
      "w": 131,
      "h": 77
    }
  },
  "makeup/唇妆/白粉/武周_唇妆2.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 556,
      "y0": 621,
      "x1": 686,
      "y1": 697,
      "w": 131,
      "h": 77
    }
  },
  "makeup/唇妆/白粉/中晚唐_乌膏唇.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 556,
      "y0": 621,
      "x1": 686,
      "y1": 697,
      "w": 131,
      "h": 77
    }
  },
  "makeup/唇妆/白粉/盛唐_唇妆3.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 556,
      "y0": 621,
      "x1": 686,
      "y1": 697,
      "w": 131,
      "h": 77
    }
  },
  "makeup/唇妆/白粉/盛唐_唇妆1.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 556,
      "y0": 621,
      "x1": 686,
      "y1": 697,
      "w": 131,
      "h": 77
    }
  },
  "makeup/唇妆/白粉/初唐_唇妆1.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 556,
      "y0": 622,
      "x1": 686,
      "y1": 697,
      "w": 131,
      "h": 76
    }
  },
  "makeup/唇妆/白粉/武周_唇妆1.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 556,
      "y0": 622,
      "x1": 686,
      "y1": 697,
      "w": 131,
      "h": 76
    }
  },
  "makeup/唇妆/素颜/盛唐_唇妆4.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 556,
      "y0": 621,
      "x1": 686,
      "y1": 697,
      "w": 131,
      "h": 77
    }
  },
  "makeup/唇妆/素颜/盛唐_唇妆2.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 556,
      "y0": 621,
      "x1": 686,
      "y1": 697,
      "w": 131,
      "h": 77
    }
  },
  "makeup/唇妆/素颜/武周_唇妆2.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 556,
      "y0": 621,
      "x1": 686,
      "y1": 697,
      "w": 131,
      "h": 77
    }
  },
  "makeup/唇妆/素颜/中晚唐_乌膏唇.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 556,
      "y0": 621,
      "x1": 686,
      "y1": 697,
      "w": 131,
      "h": 77
    }
  },
  "makeup/唇妆/素颜/盛唐_唇妆3.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 556,
      "y0": 621,
      "x1": 686,
      "y1": 697,
      "w": 131,
      "h": 77
    }
  },
  "makeup/唇妆/素颜/盛唐_唇妆1.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 556,
      "y0": 621,
      "x1": 686,
      "y1": 697,
      "w": 131,
      "h": 77
    }
  },
  "makeup/唇妆/素颜/初唐_唇妆1.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 556,
      "y0": 622,
      "x1": 686,
      "y1": 697,
      "w": 131,
      "h": 76
    }
  },
  "makeup/唇妆/素颜/武周_唇妆1.png": {
    "w": 1199,
    "h": 1312,
    "bbox": {
      "x0": 556,
      "y0": 622,
      "x1": 686,
      "y1": 697,
      "w": 131,
      "h": 76
    }
  }
};

return {tangAssetMeta};
},
"src/data/tangPlacement.js":function(require){
const hairPlacement = {
  "半翻髻": {
    "x": 0,
    "y": 0,
    "width": 1199,
    "height": 1312
  },
  "峨髻": {
    "x": 0,
    "y": 0,
    "width": 1199,
    "height": 1312
  },
  "双鬟望仙髻": {
    "x": 0,
    "y": 0,
    "width": 1199,
    "height": 1312,
    "source_scale": 1.072,
    "source_translation": [
      -50,
      -11
    ],
    "baked_into_export": true
  },
  "惊鸿髻": {
    "x": 0,
    "y": 0,
    "width": 1199,
    "height": 1312
  },
  "宝髻": {
    "x": 0,
    "y": 0,
    "width": 1199,
    "height": 1312
  },
  "堕马髻": {
    "x": 0,
    "y": -115,
    "width": 1199,
    "height": 1427,
    "source_scale": 0.636,
    "source_translation": [
      236.856,
      -114.82800000000003
    ]
  },
  "抛家髻": {
    "x": 0,
    "y": -110,
    "width": 1199,
    "height": 1422,
    "source_scale": 0.728,
    "source_translation": [
      159.92000000000002,
      -110.0
    ]
  }
};
const accessoryPlacement = {
  "半翻髻 / 梳背01": {
    "x": 620.5,
    "y": 220.5,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "半翻髻 / 梳背02": {
    "x": 620,
    "y": 220,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "半翻髻 / 步摇01": {
    "x": 418,
    "y": 272,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 28,
    "behind": false,
    "hide": false
  },
  "半翻髻 / 步摇02": {
    "x": 440,
    "y": 274,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 44,
    "behind": false,
    "hide": false
  },
  "半翻髻 / 簪花01": {
    "x": 605,
    "y": 188,
    "scale": 0.711,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "半翻髻 / 簪花02": {
    "x": 614,
    "y": 175,
    "scale": 0.731,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "半翻髻 / 簪花03": {
    "x": 615,
    "y": 180,
    "scale": 0.756,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "半翻髻 / 簪花04": {
    "x": 615,
    "y": 191,
    "scale": 0.744,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "半翻髻 / 簪钗01": {
    "x": 451,
    "y": 224,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "半翻髻 / 簪钗02": {
    "x": 455,
    "y": 228,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "半翻髻 / 簪钗03": {
    "x": 493,
    "y": 224,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "半翻髻 / 簪钗04": {
    "x": 490,
    "y": 222,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "半翻髻 / 簪钗05": {
    "x": 514,
    "y": 230,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "半翻髻 / 簪钗06": {
    "x": 433,
    "y": 216,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "峨髻 / 梳背01": {
    "x": 622.5,
    "y": 206.5,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "峨髻 / 梳背02": {
    "x": 622,
    "y": 206,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "峨髻 / 步摇01": {
    "x": 412,
    "y": 296,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 27,
    "behind": false,
    "hide": false
  },
  "峨髻 / 步摇02": {
    "x": 445,
    "y": 303,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 46,
    "behind": false,
    "hide": false
  },
  "峨髻 / 簪花01": {
    "x": 610,
    "y": 176,
    "scale": 0.679,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "峨髻 / 簪花02": {
    "x": 607,
    "y": 179,
    "scale": 0.782,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "峨髻 / 簪花03": {
    "x": 611,
    "y": 173,
    "scale": 0.769,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "峨髻 / 簪花04": {
    "x": 608,
    "y": 178,
    "scale": 0.724,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "峨髻 / 簪钗01": {
    "x": 431,
    "y": 268,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "峨髻 / 簪钗02": {
    "x": 486,
    "y": 248,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 53,
    "behind": false,
    "hide": false
  },
  "峨髻 / 簪钗03": {
    "x": 445,
    "y": 272,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "峨髻 / 簪钗04": {
    "x": 450,
    "y": 265,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "峨髻 / 簪钗05": {
    "x": 475,
    "y": 274,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "峨髻 / 簪钗06": {
    "x": 469,
    "y": 233,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 49,
    "behind": false,
    "hide": false
  },
  "双鬟望仙髻 / 梳背01": {
    "x": 617.856,
    "y": 250.568,
    "scale": 1.072,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "双鬟望仙髻 / 梳背02": {
    "x": 612.496,
    "y": 263.432,
    "scale": 1.072,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "双鬟望仙髻 / 步摇01": {
    "x": 359.504,
    "y": 309.528,
    "scale": 1.072,
    "rotation": 0,
    "opacity": 100,
    "crop": 26,
    "behind": false,
    "hide": false
  },
  "双鬟望仙髻 / 步摇02": {
    "x": 458.128,
    "y": 313.816,
    "scale": 1.072,
    "rotation": 0,
    "opacity": 100,
    "crop": 49,
    "behind": false,
    "hide": false
  },
  "双鬟望仙髻 / 簪花01": {
    "x": 606.064,
    "y": 234.488,
    "scale": 0.609968,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "双鬟望仙髻 / 簪花02": {
    "x": 614.64,
    "y": 233.416,
    "scale": 0.73432,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "双鬟望仙髻 / 簪花03": {
    "x": 611.424,
    "y": 228.056,
    "scale": 0.706448,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "双鬟望仙髻 / 簪花04": {
    "x": 609.28,
    "y": 220.552,
    "scale": 0.804,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "双鬟望仙髻 / 簪钗01": {
    "x": 453.84,
    "y": 279.512,
    "scale": 1.072,
    "rotation": 0,
    "opacity": 100,
    "crop": 52,
    "behind": false,
    "hide": false
  },
  "双鬟望仙髻 / 簪钗02": {
    "x": 475.28,
    "y": 255.928,
    "scale": 1.072,
    "rotation": 0,
    "opacity": 100,
    "crop": 52,
    "behind": false,
    "hide": false
  },
  "双鬟望仙髻 / 簪钗03": {
    "x": 493.504,
    "y": 280.584,
    "scale": 1.072,
    "rotation": 0,
    "opacity": 100,
    "crop": 58,
    "behind": false,
    "hide": false
  },
  "双鬟望仙髻 / 簪钗04": {
    "x": 463.488,
    "y": 281.656,
    "scale": 1.072,
    "rotation": 0,
    "opacity": 100,
    "crop": 56,
    "behind": false,
    "hide": false
  },
  "双鬟望仙髻 / 簪钗05": {
    "x": 525.664,
    "y": 269.864,
    "scale": 1.072,
    "rotation": 0,
    "opacity": 100,
    "crop": 63,
    "behind": false,
    "hide": false
  },
  "双鬟望仙髻 / 簪钗06": {
    "x": 454.912,
    "y": 258.072,
    "scale": 1.072,
    "rotation": 0,
    "opacity": 100,
    "crop": 47,
    "behind": false,
    "hide": false
  },
  "惊鸿髻 / 梳背01": {
    "x": 618,
    "y": 264,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "惊鸿髻 / 梳背02": {
    "x": 617,
    "y": 279,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "惊鸿髻 / 步摇01": {
    "x": 418,
    "y": 260,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 25,
    "behind": false,
    "hide": false
  },
  "惊鸿髻 / 步摇02": {
    "x": 460,
    "y": 283,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "惊鸿髻 / 簪花01": {
    "x": 616,
    "y": 203,
    "scale": 0.666,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "惊鸿髻 / 簪花02": {
    "x": 613,
    "y": 197,
    "scale": 0.679,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "惊鸿髻 / 簪花03": {
    "x": 611,
    "y": 214,
    "scale": 0.75,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "惊鸿髻 / 簪花04": {
    "x": 610,
    "y": 218,
    "scale": 0.653,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "惊鸿髻 / 簪钗01": {
    "x": 476,
    "y": 253,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "惊鸿髻 / 簪钗02": {
    "x": 493,
    "y": 235,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "惊鸿髻 / 簪钗03": {
    "x": 507,
    "y": 252,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "惊鸿髻 / 簪钗04": {
    "x": 507,
    "y": 244,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "惊鸿髻 / 簪钗05": {
    "x": 523,
    "y": 259,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "惊鸿髻 / 簪钗06": {
    "x": 464,
    "y": 240,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "宝髻 / 梳背01": {
    "x": 620.5,
    "y": 276.5,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "宝髻 / 梳背02": {
    "x": 620,
    "y": 276,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "宝髻 / 步摇01": {
    "x": 403,
    "y": 266,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 26,
    "behind": false,
    "hide": false
  },
  "宝髻 / 步摇02": {
    "x": 472,
    "y": 267,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "宝髻 / 簪花01": {
    "x": 603,
    "y": 214,
    "scale": 0.659,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "宝髻 / 簪花02": {
    "x": 614,
    "y": 210,
    "scale": 0.724,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "宝髻 / 簪花03": {
    "x": 614,
    "y": 217,
    "scale": 0.711,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "宝髻 / 簪花04": {
    "x": 615,
    "y": 212,
    "scale": 0.698,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "宝髻 / 簪钗01": {
    "x": 509,
    "y": 224,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "宝髻 / 簪钗02": {
    "x": 506,
    "y": 231,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "宝髻 / 簪钗03": {
    "x": 503,
    "y": 243,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "宝髻 / 簪钗04": {
    "x": 513,
    "y": 240,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "宝髻 / 簪钗05": {
    "x": 567,
    "y": 223,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 39,
    "behind": true,
    "hide": false
  },
  "宝髻 / 簪钗06": {
    "x": 495,
    "y": 216,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "堕马髻 / 梳背01": {
    "x": 625,
    "y": 239,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "堕马髻 / 梳背02": {
    "x": 624,
    "y": 240,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "堕马髻 / 步摇01": {
    "x": 401,
    "y": 265,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "堕马髻 / 步摇02": {
    "x": 414,
    "y": 262,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 47,
    "behind": false,
    "hide": false
  },
  "堕马髻 / 簪花01": {
    "x": 609,
    "y": 187,
    "scale": 0.88,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "堕马髻 / 簪花02": {
    "x": 619,
    "y": 175,
    "scale": 0.886,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "堕马髻 / 簪花03": {
    "x": 620,
    "y": 195,
    "scale": 0.944,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "堕马髻 / 簪花04": {
    "x": 616,
    "y": 195,
    "scale": 0.782,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "堕马髻 / 簪钗01": {
    "x": 434,
    "y": 209,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "堕马髻 / 簪钗02": {
    "x": 431,
    "y": 206,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "堕马髻 / 簪钗03": {
    "x": 451,
    "y": 219,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "堕马髻 / 簪钗04": {
    "x": 456,
    "y": 210,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "堕马髻 / 簪钗05": {
    "x": 480,
    "y": 218,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "堕马髻 / 簪钗06": {
    "x": 416,
    "y": 205,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "抛家髻 / 梳背01": {
    "x": 622.5,
    "y": 203.5,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "抛家髻 / 梳背02": {
    "x": 622,
    "y": 203,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "抛家髻 / 步摇01": {
    "x": 416,
    "y": 229,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "抛家髻 / 步摇02": {
    "x": 440,
    "y": 229,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 45,
    "behind": false,
    "hide": false
  },
  "抛家髻 / 簪花01": {
    "x": 613,
    "y": 181,
    "scale": 0.815,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "抛家髻 / 簪花02": {
    "x": 615,
    "y": 175,
    "scale": 0.815,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "抛家髻 / 簪花03": {
    "x": 612,
    "y": 168,
    "scale": 0.821,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "抛家髻 / 簪花04": {
    "x": 612,
    "y": 173,
    "scale": 0.776,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": false,
    "hide": false
  },
  "抛家髻 / 簪钗01": {
    "x": 477,
    "y": 176,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "抛家髻 / 簪钗02": {
    "x": 467,
    "y": 179,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "抛家髻 / 簪钗03": {
    "x": 485,
    "y": 183,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "抛家髻 / 簪钗04": {
    "x": 497,
    "y": 175,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "抛家髻 / 簪钗05": {
    "x": 514,
    "y": 181,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "抛家髻 / 簪钗06": {
    "x": 463,
    "y": 156,
    "scale": 1,
    "rotation": 0,
    "opacity": 100,
    "crop": 0,
    "behind": true,
    "hide": false
  },
  "半翻髻 / 玉簪": {
    "x": 454,
    "y": 223,
    "scale": 0.27,
    "rotation": -12,
    "opacity": 100,
    "crop": 45,
    "behind": false,
    "hide": false
  },
  "半翻髻 / 玉背角篦·正插": {
    "x": 619,
    "y": 211,
    "scale": 0.22,
    "rotation": 0,
    "opacity": 100,
    "crop": 38,
    "behind": false,
    "hide": false
  },
  "半翻髻 / 玉背角篦·倒插": {
    "x": 620,
    "y": 311,
    "scale": 0.22,
    "rotation": 180,
    "opacity": 100,
    "crop": 39,
    "behind": false,
    "hide": false
  },
  "峨髻 / 玉簪": {
    "x": 426,
    "y": 252,
    "scale": 0.27,
    "rotation": -5,
    "opacity": 100,
    "crop": 45,
    "behind": false,
    "hide": false
  },
  "峨髻 / 玉背角篦·正插": {
    "x": 621,
    "y": 197.35,
    "scale": 0.22,
    "rotation": 0,
    "opacity": 100,
    "crop": 35,
    "behind": false,
    "hide": false
  },
  "峨髻 / 玉背角篦·倒插": {
    "x": 617,
    "y": 328,
    "scale": 0.22,
    "rotation": 180,
    "opacity": 100,
    "crop": 39,
    "behind": false,
    "hide": false
  },
  "双鬟望仙髻 / 玉簪": {
    "x": 382.016,
    "y": 327.752,
    "scale": 0.28944,
    "rotation": -12,
    "opacity": 100,
    "crop": 45,
    "behind": false,
    "hide": false
  },
  "双鬟望仙髻 / 玉背角篦·正插": {
    "x": 617.856,
    "y": 291.304,
    "scale": 0.23584,
    "rotation": 0,
    "opacity": 100,
    "crop": 43,
    "behind": false,
    "hide": false
  },
  "双鬟望仙髻 / 玉背角篦·倒插": {
    "x": 613.568,
    "y": 352.408,
    "scale": 0.23584,
    "rotation": 180,
    "opacity": 100,
    "crop": 40,
    "behind": false,
    "hide": false
  },
  "惊鸿髻 / 玉簪": {
    "x": 510,
    "y": 209,
    "scale": 0.27,
    "rotation": -5,
    "opacity": 100,
    "crop": 45,
    "behind": false,
    "hide": false
  },
  "惊鸿髻 / 玉背角篦·正插": {
    "x": 616,
    "y": 270,
    "scale": 0.22,
    "rotation": 0,
    "opacity": 100,
    "crop": 43,
    "behind": false,
    "hide": false
  },
  "惊鸿髻 / 玉背角篦·倒插": {
    "x": 611,
    "y": 304,
    "scale": 0.22,
    "rotation": 180,
    "opacity": 100,
    "crop": 41,
    "behind": false,
    "hide": false
  },
  "宝髻 / 玉簪": {
    "x": 493,
    "y": 216,
    "scale": 0.27,
    "rotation": -12,
    "opacity": 100,
    "crop": 45,
    "behind": false,
    "hide": false
  },
  "宝髻 / 玉背角篦·正插": {
    "x": 619,
    "y": 267,
    "scale": 0.22,
    "rotation": 0,
    "opacity": 100,
    "crop": 43,
    "behind": false,
    "hide": false
  },
  "宝髻 / 玉背角篦·倒插": {
    "x": 616,
    "y": 295,
    "scale": 0.22,
    "rotation": 180,
    "opacity": 100,
    "crop": 41,
    "behind": false,
    "hide": false
  },
  "堕马髻 / 玉簪": {
    "x": 413,
    "y": 214,
    "scale": 0.27,
    "rotation": -4,
    "opacity": 100,
    "crop": 45,
    "behind": false,
    "hide": false
  },
  "堕马髻 / 玉背角篦·正插": {
    "x": 624,
    "y": 209,
    "scale": 0.22,
    "rotation": 0,
    "opacity": 100,
    "crop": 41,
    "behind": false,
    "hide": false
  },
  "堕马髻 / 玉背角篦·倒插": {
    "x": 617,
    "y": 315,
    "scale": 0.22,
    "rotation": 180,
    "opacity": 100,
    "crop": 38,
    "behind": false,
    "hide": false
  },
  "抛家髻 / 玉簪": {
    "x": 444,
    "y": 181,
    "scale": 0.27,
    "rotation": 1,
    "opacity": 100,
    "crop": 45,
    "behind": false,
    "hide": false
  },
  "抛家髻 / 玉背角篦·正插": {
    "x": 621,
    "y": 194,
    "scale": 0.22,
    "rotation": 0,
    "opacity": 100,
    "crop": 40,
    "behind": false,
    "hide": false
  },
  "抛家髻 / 玉背角篦·倒插": {
    "x": 617,
    "y": 304,
    "scale": 0.22,
    "rotation": 180,
    "opacity": 100,
    "crop": 40,
    "behind": false,
    "hide": false
  }
};
const accessoryMeta = {
  "梳背01": {
    "width": 235,
    "height": 119
  },
  "梳背02": {
    "width": 230,
    "height": 114
  },
  "步摇01": {
    "width": 427,
    "height": 191
  },
  "步摇02": {
    "width": 400,
    "height": 235
  },
  "簪花01": {
    "width": 395,
    "height": 213
  },
  "簪花02": {
    "width": 347,
    "height": 209
  },
  "簪花03": {
    "width": 365,
    "height": 206
  },
  "簪花04": {
    "width": 400,
    "height": 192
  },
  "簪钗01": {
    "width": 445,
    "height": 80
  },
  "簪钗02": {
    "width": 445,
    "height": 78
  },
  "簪钗03": {
    "width": 445,
    "height": 117
  },
  "簪钗04": {
    "width": 445,
    "height": 65
  },
  "簪钗05": {
    "width": 445,
    "height": 85
  },
  "簪钗06": {
    "width": 445,
    "height": 97
  },
  "玉簪": {
    "width": 1223,
    "height": 1181
  },
  "玉背角篦·正插": {
    "width": 1254,
    "height": 1245
  },
  "玉背角篦·倒插": {
    "width": 1254,
    "height": 1245
  }
};

return {hairPlacement,accessoryPlacement,accessoryMeta};
},
"src/components/mirrorPortrait.js":function(require){
const { MIRROR, PORTRAIT_CANVAS, PORTRAIT_PLACEMENT } = require("src/data/tangSceneLayout.js");
const { resolveLayers } = require("src/data/tangMakeups.js");
const { el } = require("src/utils/dom.js");

/**
 * 把妆容状态铺成一组绝对定位的图层（DOM 版）。
 * 梳妆台的铜镜与结篇页的展镜共用这一份定位逻辑，
 * 保证「镜中形象」与「结篇形象」的图层顺序、坐标、旋转、裁切完全一致。
 *
 * @param {HTMLElement} container 1199×1312 的人物容器
 * @param {Map} layerEls 复用的 img 节点表（key → img）
 * @param {object} makeup 妆容状态
 */
function applyLayers(container, layerEls, makeup, options = {}) {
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
function createMirrorPortrait() {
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
function preloadLayers(paths) {
  const run = () => {
    for (const src of paths) {
      const img = new Image();
      img.src = src;
    }
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 1800 });
  else setTimeout(run, 600);
}

return {applyLayers,createMirrorPortrait,preloadLayers};
},
"src/utils/dom.js":function(require){
/**
 * 极简 DOM 辅助：无框架、无构建步骤，直接产出 DOM 节点。
 * 后续若要迁移到 Vue/React，只需按同名组件替换渲染层，数据与状态逻辑可原样复用。
 */
function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'html') node.innerHTML = value;
    else if (key === 'style' && typeof value === 'object') Object.assign(node.style, value);
    else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === 'dataset') {
      Object.assign(node.dataset, value);
    } else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of [].concat(children)) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

function svgEl(tag, attrs = {}, children = []) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    node.setAttribute(key, String(value));
  }
  for (const child of [].concat(children)) if (child) node.append(child);
  return node;
}

/** 关闭图标（线性） */
function closeIcon() {
  const svg = svgEl('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, [
    svgEl('path', { d: 'M3.2 3.2 12.8 12.8M12.8 3.2 3.2 12.8' }),
  ]);
  return svg;
}

return {el,clear,svgEl,closeIcon};
}
};
const cache={}; function require(id){return cache[id]||(cache[id]=modules[id](require));}
require("src/finale/main.js");
})();
