/* Generated from the editable modules by tools/build-local.mjs. */
(()=>{
const modules={
"src/main.js":function(require){
const { mountTangScene } = require("src/components/tangDressingScene.js");

/**
 * 入口：仅挂载唐代场景（纯静态 ES Module，无构建步骤）。
 * 样式在 index.html 中通过 <link> 引入，便于直接部署到 GitHub Pages。
 * 未来四朝站点可在此处改为场景切换/路由，唐代本身保持为可独立嵌入的组件。
 */
function boot() {
  mountTangScene(document.body);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}

return {};
},
"src/components/tangDressingScene.js":function(require){
const { MIRROR, SCENE } = require("src/data/tangSceneLayout.js");
const { makeupById, makeupGroups, resolveLayers, tangMakeups } = require("src/data/tangMakeups.js");
const {
  closeDrawer,
  closeKnowledge,
  getState,
  goStage,
  isPristine,
  openTool,
  resetMakeup,
  selectMakeup,
  setActiveGroup,
  subscribe,
} = require("src/store/tangStore.js");
const { createArchiveDrawer } = require("src/components/archiveDrawer.js");
const { createKnowledgeDrawer } = require("src/components/knowledgeDrawer.js");
const { createMirrorPortrait, preloadLayers } = require("src/components/mirrorPortrait.js");
const { createToolHotspots } = require("src/components/toolHotspots.js");
const { createToolPreview } = require("src/components/toolPreview.js");
const { finishDressing, persistMakeup, restoreMakeup } = require("src/state/tangExternal.js");
const { el, svgEl } = require("src/utils/dom.js");

/**
 * 唐代梳妆场景：背景 + 镜中人物 + 透明热区 + 右侧选择抽屉 + 左侧知识抽屉。
 * 只组装，不持有业务状态；状态全部来自 store，便于后续朝代复用。
 */
function mountTangScene(root = document.body) {
  const stage = el('div', { class: 'stage', 'aria-label': '唐代梳妆台场景' });

  const bg = el('img', {
    class: 'stage__bg',
    src: SCENE.background,
    alt: '唐代室内妆台：铜花镜、漆奁与十式妆具',
    draggable: 'false',
    fetchpriority: 'high',
  });
  stage.append(bg);

  const portrait = createMirrorPortrait();
  stage.append(portrait.el);

  /* ---------------- 场景变换：背景、人物、热区共用一个整体 ---------------- */
  function computeBase() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const narrow = vw <= 900;
    // 窄屏：抽屉改成下方抽屉，场景整体缩到上半屏，画面与镜中人物仍完整可见
    const k = narrow
      ? Math.min(vw / SCENE.width, (vh * 0.52) / SCENE.height)
      : Math.min(vw / SCENE.width, vh / SCENE.height);
    const x = (vw - SCENE.width * k) / 2;
    const y = narrow
      ? Math.max(72, vh * 0.075)
      : (vh - SCENE.height * k) / 2;
    return { x, y, k, narrow };
  }

  let current = { left: 0, top: 0, scale: 1 };

  /**
   * 知识抽屉展开时，把铜镜与镜中人作为一个整体向左移动；
   * 空间不足时再等比缩小，保证人物不被右侧抽屉遮挡。
   */
  function fitScene(animate = true) {
    const state = getState();
    const base = computeBase();
    let { x, y, k } = base;

    if (!base.narrow && state.knowledge.isOpen && state.knowledge.makeupId) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const drawerW = state.drawer.isOpen ? drawerEl.offsetWidth : 0;
      const knowW = knowledgeEl.offsetWidth;
      const availW = Math.max(240, vw - drawerW - knowW);
      const margin = 20;

      k = Math.min(
        base.k,
        Math.max(120, availW - margin * 2) / MIRROR.box.width,
        Math.max(120, vh - margin * 2) / MIRROR.box.height
      );

      // 横向：镜面水平居中于抽屉左侧的可用区域
      const cx = MIRROR.box.x + MIRROR.box.width / 2;
      x = availW / 2 - cx * k;

      // 纵向：保持原有位置，仅在镜面碰到上下边缘时微调
      const mirrorTop = y + MIRROR.box.y * k;
      const mirrorBottom = mirrorTop + MIRROR.box.height * k;
      if (mirrorTop < margin) y += margin - mirrorTop;
      else if (mirrorBottom > vh - margin) y -= mirrorBottom - (vh - margin);
    }

    if (!animate) {
      // 初次布局与窗口缩放时不做过渡，避免开场缩放或拖拽窗口时的迟滞
      stage.style.transition = 'none';
      stage.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
      void stage.offsetWidth;
      stage.style.transition = '';
    } else {
      stage.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
    }
    current = { left: x, top: y, scale: k };
  }

  /** 供热区与悬停介绍换算屏幕坐标 */
  function getFrame() {
    const rect = stage.getBoundingClientRect();
    const scale = SCENE.width ? rect.width / SCENE.width : 1;
    if (!scale) return current;
    return { left: rect.left, top: rect.top, scale };
  }

  const preview = createToolPreview({ getFrame });

  const hotspots = createToolHotspots({
    getFrame,
    onSelect: (toolId) => {
      preview.hide();
      openTool(toolId);
    },
    onHover: (toolId, point) => preview.show(toolId, point),
    onHoverEnd: () => preview.scheduleHide(),
  });
  stage.append(hotspots.el);

  const masthead = el('div', { class: 'masthead' }, [
    el('div', { class: 'masthead__brand' }, [
      el('p', { class: 'masthead__hint', text: '点击妆具，开启镜前梳妆' }),
    ]),
    el('div', { class: 'masthead__aside' }, [
      el('button', {
        class: 'text-btn',
        type: 'button',
        'data-action': 'reset',
        text: '卸妆',
        title: '恢复素颜初始状态',
        onclick: () => resetMakeup(),
      }),
    ]),
  ]);

  const stateStrip = el('div', { class: 'state-strip', 'aria-live': 'polite' });

  /* ---------------- 妆成入镜：进入第三部分「结篇」 ---------------- */
  const finishArrow = svgEl('svg', { viewBox: '0 0 16 12', 'aria-hidden': 'true', focusable: 'false' }, [
    svgEl('path', {
      d: 'M1 6 H13 M9 1.6 L14.2 6 L9 10.4',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.1',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    }),
  ]);

  const finishBtn = el('button', {
    class: 'finish-btn',
    type: 'button',
    'data-action': 'finish',
    title: '完成梳妆，进入结篇「一镜照千年」',
    onclick: () => {
      if (finishBtn.disabled) return;
      finishBtn.disabled = true;
      finishBtn.classList.add('is-leaving');
      finishDressing({
        onLeave: () => document.body.classList.add('is-finishing'),
      });
    },
  }, [
    el('span', { class: 'finish-btn__seal', 'aria-hidden': 'true', text: '妝' }),
    el('span', { class: 'finish-btn__text', text: '妆成入镜' }),
    el('span', { class: 'finish-btn__arrow', 'aria-hidden': 'true' }, [finishArrow]),
  ]);

  const finishBar = el('div', { class: 'finish-bar' }, [
    el('p', { class: 'finish-bar__hint', text: '妆毕，可入结篇' }),
    finishBtn,
  ]);

  const finishVeil = el('div', { class: 'finish-veil', 'aria-hidden': 'true' });

  const drawer = createArchiveDrawer();
  const drawerEl = drawer.el;
  const knowledge = createKnowledgeDrawer({ onClose: closeKnowledge });
  const knowledgeEl = knowledge.el;

  root.append(stage, masthead, stateStrip, knowledgeEl, drawerEl, preview.el, finishBar, finishVeil);

  window.addEventListener('resize', () => fitScene(false));
  fitScene(false);

  /* ---------------- 渲染 ---------------- */
  const ORDER = [
    'base',
    'blush',
    'foreheadYellow',
    'eyebrow',
    'eye',
    'lip',
    'huadian',
    'mianye',
    'xiehong',
    'buyao',
    'hairpin',
    'hair',
    'flower',
    'comb',
  ];

  function renderStateStrip(makeup) {
    stateStrip.replaceChildren();
    const items = [];
    for (const key of ORDER) {
      const group = makeupGroups[key];
      if (!group) continue;
      const value = makeup[group.stateKey];
      if (!value) continue;
      if (key === 'base') {
        if (value !== 'powder') continue;
        items.push({ label: '底妆', name: '白妆' });
        continue;
      }
      const option = makeupById.get(value);
      if (option) {
        const short = option.name;
        // 名称里已含分类词时不再重复前缀（如「点状面靥」）
        const tab = short.includes(group.tab) ? '' : group.tab;
        items.push({ label: tab, name: short });
      }
    }
    stateStrip.classList.toggle('is-empty', items.length === 0);
    items.forEach((item, index) => {
      stateStrip.append(
        el('span', { class: 'state-strip__item' }, [
          index ? el('span', { class: 'state-strip__dot' }) : null,
          el('span', {
            text: item.label ? `${item.label} · ${item.name}` : item.name,
          }),
        ])
      );
    });
  }

  function render(state) {
    portrait.update(state.makeup);
    drawer.update(state);
    knowledge.update(state);
    renderStateStrip(state.makeup);
    const resetBtn = masthead.querySelector('[data-action="reset"]');
    if (resetBtn) resetBtn.disabled = isPristine(state.makeup);
    document.body.dataset.drawerOpen = state.drawer.isOpen ? 'true' : 'false';
    document.body.dataset.knowledgeOpen = state.knowledge.isOpen ? 'true' : 'false';
    preview.hide();
    fitScene();
  }

  /* ---------------- 状态传递：复原上一次妆容，并在换妆后落盘 ---------------- */
  restoreMakeup();

  subscribe(render);
  render(getState());
  persistMakeup();

  /* ---------------- 预载：让换妆即时生效 ---------------- */
  const paths = new Set();
  for (const m of tangMakeups) { paths.add(m.assetPath); for (const src of Object.values(m.variants || {})) paths.add(src); }
  for (const layer of resolveLayers(getState().makeup)) paths.add(layer.src);
  preloadLayers([...paths]);

  /* ---------------- 调试模式 ?debug=1 ---------------- */
  const params = new URLSearchParams(window.location.search);
  if (params.get('debug') === '1') {
    document.body.classList.add('debug');
    hotspots.showDebugLabels(true);
    root.append(
      el('div', {
        class: 'debug-hint',
        text: `debug · 场景 ${SCENE.width}×${SCENE.height} · 视口 ${window.innerWidth}×${window.innerHeight}`,
      })
    );

    // 调试辅助：?debug=1&seed=TANG_M002,TANG_V023&tool=TANG_T002&stage=makeup-select
    const seed = params.get('seed');
    if (seed) {
      for (const id of seed.split(',')) {
        if (id.trim()) selectMakeup(id.trim());
      }
    }
    const toolId = params.get('tool');
    if (toolId) {
      openTool(toolId);
      const stageName = params.get('stage');
      if (stageName === 'makeup-select') goStage(stageName);
      const group = params.get('group');
      if (group) setActiveGroup(group);
    }
  }

  /* ---------------- 键盘 ---------------- */
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && getState().drawer.isOpen) closeDrawer();
  });

  return { stage, drawer, knowledge };
}

return {mountTangScene};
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
"src/store/tangStore.js":function(require){
const { makeupGroups, makeupById } = require("src/data/tangMakeups.js");
const { toolById } = require("src/data/tangTools.js");

/**
 * 页面状态：人物换妆状态、右侧抽屉与左侧知识抽屉彼此独立。
 *   makeup    —— 镜中人物当前穿戴
 *   drawer    —— 右侧抽屉（器物介绍 / 妆容选择）
 *   knowledge —— 左侧知识抽屉（所选妆容的介绍与史料）
 */
function createInitialMakeupState() {
  return {
    base: 'bare', // 'bare' | 'powder'
    eyebrow: null,
    eye: null,
    blush: null,
    lip: null,
    foreheadYellow: false,
    huadian: null,
    mianye: false,
    xiehong: false,
    hair: null,
    flower: null,
    comb: null,
    buyao: null,
    hairpin: null,
  };
}

const store = {
  makeup: createInitialMakeupState(),
  drawer: {
    isOpen: false,
    toolId: null,
    activeMakeupId: null,
    activeGroup: null,
    stage: 'tool-intro', // tool-intro | makeup-select
  },
  knowledge: {
    isOpen: false,
    makeupId: null,
  },
};

const listeners = new Set();

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  for (const fn of listeners) fn(store);
}

function getState() {
  return store;
}

/** 当前分组里选中的值（用于选中态渲染） */
function isSelected(groupKey, option, makeup) {
  const group = makeupGroups[groupKey] || makeupGroups[option.category];
  if (!group) return false;
  const value = makeup[group.stateKey];
  if (option.category === 'base') return value === option.value;
  if (group.mode === 'toggle') return value === option.id;
  return value === option.id;
}

/* ------------------------------ 知识抽屉 ------------------------------ */

/** 素颜没有可展开的介绍与史料，视同未施妆 */
function isBareOption(option) {
  return Boolean(option) && option.category === 'base' && option.value === 'bare';
}

function openKnowledge(makeupId) {
  const option = makeupById.get(makeupId);
  if (!option || isBareOption(option)) {
    closeKnowledgeState();
    return;
  }
  store.knowledge.isOpen = true;
  store.knowledge.makeupId = makeupId;
}

function closeKnowledgeState() {
  store.knowledge.isOpen = false;
  store.knowledge.makeupId = null;
}

/* ------------------------------ 动作 ------------------------------ */

function selectMakeup(makeupId) {
  const option = makeupById.get(makeupId);
  if (!option) return;
  const group = makeupGroups[option.category];
  const key = group.stateKey;

  if (option.category === 'base') {
    store.makeup.base = option.value;
    store.drawer.activeMakeupId = option.id;
  } else if (group.mode === 'toggle') {
    store.makeup[key] = store.makeup[key] === option.id ? false : option.id;
    store.drawer.activeMakeupId = store.makeup[key] ? option.id : null;
  } else {
    store.makeup[key] = store.makeup[key] === option.id ? null : option.id;
    store.drawer.activeMakeupId = store.makeup[key] ? option.id : null;
  }

  // 换妆即展开对应知识与史料；取消选择则收回
  if (store.drawer.activeMakeupId && store.makeup[key] !== false && store.makeup[key] !== null) {
    openKnowledge(store.drawer.activeMakeupId);
  } else {
    closeKnowledgeState();
  }
  emit();
}

/** 直接切换某个分组的选中项（供「取消」等操作使用） */
function clearCategory(category) {
  const group = makeupGroups[category];
  if (!group) return;
  if (category === 'base') return; // 底妆始终二选一
  store.makeup[group.stateKey] = group.mode === 'toggle' ? false : null;
  if (store.drawer.activeMakeupId && makeupById.get(store.drawer.activeMakeupId)?.category === category) {
    store.drawer.activeMakeupId = null;
  }
  if (store.knowledge.makeupId && makeupById.get(store.knowledge.makeupId)?.category === category) {
    closeKnowledgeState();
  }
  emit();
}

function openTool(toolId) {
  const tool = toolById.get(toolId);
  if (!tool) return;
  store.drawer.isOpen = true;
  store.drawer.toolId = toolId;
  store.drawer.stage = tool.hasMakeup ? 'makeup-select' : 'tool-intro';
  const groups = tool.groups || [];
  store.drawer.activeGroup = groups[0] || null;
  const group = groups[0] ? makeupGroups[groups[0]] : null;
  store.drawer.activeMakeupId = group ? pickSelectedInGroup(group) : null;
  closeKnowledgeState();
  emit();
}

function pickSelectedInGroup(group) {
  const value = store.makeup[group.stateKey];
  if (!value || value === true) return null;
  if (group.stateKey === 'base') return value === 'powder' ? 'TANG_M006' : 'TANG_M007';
  return value;
}

function setActiveGroup(groupKey) {
  store.drawer.activeGroup = groupKey;
  const group = makeupGroups[groupKey];
  store.drawer.activeMakeupId = group ? pickSelectedInGroup(group) : null;
  // 切换分组时，若新分组已有选择则同步更新知识内容，否则收回
  if (store.drawer.activeMakeupId) openKnowledge(store.drawer.activeMakeupId);
  else closeKnowledgeState();
  emit();
}

function goStage(stage) {
  store.drawer.stage = stage;
  if (stage !== 'makeup-select') closeKnowledgeState();
  emit();
}

function closeKnowledge() {
  closeKnowledgeState();
  emit();
}

function closeDrawer() {
  store.drawer.isOpen = false;
  closeKnowledgeState();
  emit();
}

/**
 * 用外部传入的状态复原人物（结篇页「重返镜前」、刷新页面、直接带参打开）。
 * 只接受当前素材表中真实存在、且所属分组正确的选项；无法识别的键值一律忽略，
 * 因此旧链接或残缺参数不会让人物出现错误图层。
 */
function applyMakeupState(partial) {
  if (!partial || typeof partial !== 'object') return false;

  const next = createInitialMakeupState();
  if (partial.base === 'powder' || partial.base === 'bare') {
    next.base = partial.base;
  }

  for (const key of Object.keys(makeupGroups)) {
    if (key === 'base') continue;
    const group = makeupGroups[key];
    const value = partial[group.stateKey];
    if (!value || typeof value !== 'string') continue;
    const option = makeupById.get(value);
    if (!option || option.category !== group.key) continue;
    next[group.stateKey] = option.id;
  }

  const changed = Object.keys(next).some((k) => next[k] !== store.makeup[k]);
  store.makeup = next;
  store.drawer.activeMakeupId = store.drawer.activeGroup
    ? pickSelectedInGroup(makeupGroups[store.drawer.activeGroup])
    : null;
  closeKnowledgeState();
  if (changed) emit();
  return changed;
}

/** 卸妆 / 恢复素颜：一次性回到初始人物状态 */
function resetMakeup() {
  store.makeup = createInitialMakeupState();
  store.drawer.activeMakeupId = store.drawer.activeGroup
    ? pickSelectedInGroup(makeupGroups[store.drawer.activeGroup])
    : null;
  closeKnowledgeState();
  emit();
}

function isPristine(makeup = store.makeup) {
  const init = createInitialMakeupState();
  return Object.keys(init).every((k) => makeup[k] === init[k]);
}

return {createInitialMakeupState,subscribe,getState,isSelected,selectMakeup,clearCategory,openTool,setActiveGroup,goStage,closeKnowledge,closeDrawer,applyMakeupState,resetMakeup,isPristine};
},
"src/data/tangTools.js":function(require){
/**
 * 唐代妆具数据（对应数据库「妆具表」TANG_T001–TANG_T010）。
 * hotspot 坐标为 1672×941 场景坐标系，直接取自正式背景图中的实物位置。
 * 热区完全透明，仅在悬停/键盘聚焦时出现暗金色细轮廓与小型名称提示。
 */
const tangTools = [
  {
    id: 'TANG_T001',
    name: '铜镜',
    fullName: '铜镜',
    category: '照容器具',
    archiveId: 'A_TANG_MIRROR',
    hasMakeup: false,
    intro: '唐代铜镜既是照容梳妆的实用器具，也是纹饰与工艺的载体。',
    introNote: '镜中换妆为本页的主要互动，铜镜本身仅保留器物介绍。',
    hotspots: [{ shape: 'ring', label: '铜镜' }],
  },
  {
    id: 'TANG_T010',
    name: '妆奁',
    fullName: '妆奁（综合收纳）',
    category: '综合梳妆容器',
    archiveId: 'A_TANG_CASE',
    hasMakeup: false,
    intro: '集中收纳梳妆器物的漆奁，此处为观察与介绍入口。',
    introNote: '妆奁不直接切换妆容，仅展示器物介绍。',
    hotspots: [{ shape: 'rect', x: 10, y: 330, w: 470, h: 465, label: '妆奁' }],
  },
  {
    id: 'TANG_T003',
    name: '粉盒',
    fullName: '粉盒（妆粉）',
    category: '底妆用品',
    archiveId: 'A_TANG_POWDER',
    hasMakeup: true,
    intro: '盛放或取用妆粉的容器。互动在素颜与白粉妆之间切换，后者为数字提亮示意。',
    groups: ['base'],
    hotspots: [{ shape: 'ellipse', x: 264, y: 700, w: 186, h: 154, label: '粉盒' }],
  },
  {
    id: 'TANG_T004',
    name: '胭脂盒',
    fullName: '胭脂盒',
    category: '面颊妆用品',
    archiveId: 'A_TANG_ROUGE',
    hasMakeup: true,
    intro: '存放胭脂等红色妆料的盒类；在此可选择八种面颊红晕。',
    groups: ['blush'],
    hotspots: [{ shape: 'ellipse', x: 481, y: 690, w: 168, h: 118, label: '胭脂盒' }],
  },
  {
    id: 'TANG_T005',
    name: '唇脂盒',
    fullName: '唇脂盒（口脂容器）',
    category: '唇妆用品',
    archiveId: 'A_TANG_LIP',
    hasMakeup: true,
    intro: '用于收纳唇脂／口脂一类脂膏的容器。',
    groups: ['lip'],
    hotspots: [{ shape: 'ellipse', x: 693, y: 713, w: 119, h: 84, label: '唇脂盒' }],
  },
  {
    id: 'TANG_T007',
    name: '额黄粉盒',
    fullName: '额黄妆料（黄粉盒）',
    category: '额部妆饰用品',
    archiveId: 'A_TANG_FOREHEAD',
    hasMakeup: true,
    intro: '盛放黄色妆料的粉盒，用于演示额黄（涂黄），可与花钿同时施用。',
    groups: ['foreheadYellow'],
    hotspots: [{ shape: 'ellipse', x: 846, y: 698, w: 145, h: 91, label: '额黄' }],
  },
  {
    id: 'TANG_T002',
    name: '眉妆用品',
    fullName: '眉黛（画眉用品）',
    category: '眉妆用品',
    archiveId: 'A_TANG_BROWS',
    hasMakeup: true,
    intro: '画眉所用的黛料与笔具；在此可择二十四种眉式与五款眼妆。',
    groups: ['eyebrow', 'eye'],
    hotspots: [{ shape: 'rect', x: 536, y: 800, w: 336, h: 62, label: '画眉用品' }],
  },
  {
    id: 'TANG_T006',
    name: '花钿面饰匣',
    fullName: '面饰匣（花钿、面靥与斜红）',
    category: '面饰收纳器具',
    archiveId: 'A_TANG_FACE',
    hasMakeup: true,
    intro: '收纳花钿、面靥、斜红一类面饰的匣盒；三类面饰可分别选用。',
    groups: ['huadian', 'mianye', 'xiehong'],
    hotspots: [{ shape: 'rect', x: 1047, y: 595, w: 169, h: 183, label: '面饰匣' }],
  },
  {
    id: 'TANG_T008',
    name: '梳篦',
    fullName: '梳篦与发髻用品',
    category: '梳发用品',
    archiveId: 'A_TANG_HAIR',
    hasMakeup: true,
    intro: '梳理头发、制作髻式的器具；在此可挽七款完整髻式。',
    groups: ['hair'],
    hotspots: [{ shape: 'rect', x: 900, y: 756, w: 288, h: 104, label: '梳篦' }],
  },
  {
    id: 'TANG_T009',
    name: '发饰盒',
    fullName: '发饰匣（簪花、梳背、步摇与簪钗）',
    category: '发饰收纳用品',
    archiveId: 'A_TANG_HAIRPIN',
    hasMakeup: true,
    intro: '唐代发饰互动入口，分为簪花、梳背、步摇、簪钗四类，分别择选。',
    groups: ['flower', 'comb', 'buyao', 'hairpin'],
    hotspots: [
      { shape: 'rect', x: 1250, y: 599, w: 374, h: 188, label: '发饰盒' },
      { shape: 'rect', x: 1180, y: 744, w: 269, h: 98, label: '发饰盒' },
    ],
  },
];

const toolById = new Map(tangTools.map((t) => [t.id, t]));

return {tangTools,toolById};
},
"src/components/archiveDrawer.js":function(require){
const { makeupById } = require("src/data/tangMakeups.js");
const { toolById } = require("src/data/tangTools.js");
const { isSelected, goStage, setActiveGroup, selectMakeup, closeDrawer } = require("src/store/tangStore.js");
const { renderToolIntro } = require("src/components/toolIntro.js");
const { renderMakeupSelector } = require("src/components/makeupSelector.js");
const { clear, el } = require("src/utils/dom.js");

/**
 * 右侧抽屉：同一容器内切换两层（器物介绍 / 妆容选择）。
 * 所选妆容的介绍与史料由左侧知识抽屉承担，这里不再跳转第三层。
 */
function createArchiveDrawer() {
  const panel = el('aside', {
    class: 'drawer',
    'aria-label': '梳妆器物与妆容选择',
    'aria-hidden': 'true',
  });

  const actions = {
    close: closeDrawer,
    goStage,
    setActiveGroup,
    selectMakeup,
    openSelector: () => goStage('makeup-select'),
  };

  let lastKey = '';
  let lastView = '';

  function update(state) {
    const { drawer, makeup } = state;
    panel.classList.toggle('is-open', drawer.isOpen);
    panel.setAttribute('aria-hidden', drawer.isOpen ? 'false' : 'true');

    if (!drawer.isOpen || !drawer.toolId) return;

    const tool = toolById.get(drawer.toolId);
    if (!tool) return;

    const stage = drawer.stage;
    // 仅在与内容相关的状态变化时重建，避免同一内容反复重绘
    const key = JSON.stringify({
      tool: drawer.toolId,
      stage,
      group: drawer.activeGroup,
      knowledge: state.knowledge.isOpen,
      makeup,
    });
    if (key === lastKey) return;
    lastKey = key;

    let content;
    if (stage === 'makeup-select' && tool.hasMakeup) {
      content = renderMakeupSelector({
        tool,
        makeup,
        activeGroup: drawer.activeGroup,
        isSelected: (groupKey, option) => isSelected(groupKey, option, makeup),
        knowledgeOpen: state.knowledge.isOpen,
        actions,
      });
    } else {
      content = renderToolIntro({
        tool,
        actions,
      });
    }

    const view = `${drawer.toolId}/${stage}/${drawer.activeGroup}`;
    const scrollTop = view === lastView ? (panel.querySelector('.drawer__scroll')?.scrollTop || 0) : 0;
    clear(panel);
    panel.append(content);
    const scroll = panel.querySelector('.drawer__scroll');
    if (scroll) scroll.scrollTop = scrollTop;
    lastView = view;
    if (drawer.isOpen) panel.classList.add('is-open');
  }

  return { el: panel, update };
}

return {createArchiveDrawer};
},
"src/components/toolIntro.js":function(require){
const { toolKnowledge } = require("src/data/tangKnowledge.js");
const { drawerHead, evidenceFigure, paragraphs } = require("src/components/drawerParts.js");
const { el } = require("src/utils/dom.js");
function renderToolIntro({tool,actions}) {
 const k=toolKnowledge[tool.id];
 return el('div',{style:{display:'contents'}},[drawerHead({onClose:actions.close}),el('div',{class:'drawer__body'},[el('div',{class:'drawer__scroll'},[el('h2',{class:'title-lg',text:tool.name}),el('div',{class:'rule'}),...(k?.chapters||[]).map(c=>el("section",{class:"knowledge-section"},[el("h3",{class:"knowledge-section__title",text:c.title}),...paragraphs(c.content)])),...(k?.images||[]).map(i=>evidenceFigure({src:i.src,title:i.title||i.name}))])])]);
}

return {renderToolIntro};
},
"src/data/tangKnowledge.js":function(require){
const makeupKnowledge = {
  "TANG_M007": {
    "id": "TANG_M007",
    "name": "素颜",
    "category": "",
    "groupLabel": "",
    "period": "",
    "summary": "未叠加粉妆的初始人物底图。",
    "intro": [
      {
        "heading": "",
        "text": "未叠加粉妆的初始人物底图。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": null,
    "images": [],
    "imageNote": "",
    "sources": []
  },
  "TANG_M006": {
    "id": "TANG_V2_M001",
    "name": "白妆",
    "category": "粉妆",
    "groupLabel": "面妆",
    "period": "初唐；盛唐；中唐",
    "summary": "薄施白粉，保留自然面部轮廓",
    "intro": [
      {
        "heading": "妆容特征",
        "text": "白妆以敷粉为主要特征，通过白粉使面部显得洁净明亮，并不一定需要浓重的胭脂。初唐墓葬壁画及《步辇图》中的宫女形象均可见这种妆面。盛唐和中唐的仕女图像中，白妆仍与其他浓淡不同的妆式并存。"
      },
      {
        "heading": "历史与审美",
        "text": "白色底妆还可以衬托眉黛、朱唇与额间面饰，使不同颜色在面部形成鲜明的层次。"
      },
      {
        "heading": "敷粉方式",
        "text": "白粉不仅可以敷在面部，手部等露出肌肤亦可施粉。《步辇图》宫女与李震墓、燕妃墓的女侍形象保存了早期白妆的视觉线索。粉的浓淡也会影响眉黛和唇色的对比。"
      },
      {
        "heading": "妆饰风尚",
        "text": "白居易《江岸梨花》将白妆素袖与孀妇形象相联系，说明白妆在不同生活情境中可以具有不同含义，并非只代表一种审美。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-1至3-3、3-52、3-65。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第22-23,54,62-63页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_650.png",
        "title": "《步辇图》卷白妆宫女",
        "name": "《步辇图》卷白妆宫女"
      },
      {
        "src": "assets/tang/evidence/checked/zhu_139.png",
        "title": "李震墓白妆女侍",
        "name": "李震墓白妆女侍"
      },
      {
        "src": "assets/tang/evidence/checked/zhu_140.png",
        "title": "燕妃墓白妆女侍",
        "name": "燕妃墓白妆女侍"
      },
      {
        "src": "assets/tang/evidence/checked/zhu_361.png",
        "title": "白妆仕女",
        "name": "白妆仕女"
      },
      {
        "src": "assets/tang/evidence/checked/zhu_414.png",
        "title": "《簪花仕女图》白妆仕女",
        "name": "《簪花仕女图》白妆仕女"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M002": {
    "id": "TANG_V2_M002",
    "name": "桃花妆",
    "category": "胭脂",
    "groupLabel": "面妆",
    "period": "初唐",
    "summary": "两颊浅红，柔和晕染",
    "intro": [
      {
        "heading": "桃花般的红晕",
        "text": "《妆台记》以胭脂的浓淡区分红妆，浅红者称桃花妆。白皙的粉面衬以柔和红色，宛如桃花初绽。唐初墓室壁画中的淡红妆面，呈现出这一时期清丽的妆饰风尚。"
      },
      {
        "heading": "初唐的淡红妆",
        "text": "乾封二年（667年）韦贵妃墓壁画中的女主人，脸颊浅红与白粉相映。唐太宗徐贤妃《赋得北方有佳人》以“柳叶眉间发，桃花脸上生”描写女子的眉目与面容，也是桃花妆意象在唐诗中的体现。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-4 韦贵妃墓。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第23页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_141.png",
        "title": "韦贵妃墓桃花妆女主",
        "name": "韦贵妃墓桃花妆女主"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M003": {
    "id": "TANG_V2_M003",
    "name": "飞霞妆",
    "category": "胭脂",
    "groupLabel": "面妆",
    "period": "初唐",
    "summary": "薄施朱色后覆粉，白里透红",
    "intro": [
      {
        "heading": "薄朱覆粉",
        "text": "《妆台记》记载飞霞妆的特点为薄施朱色，再覆白粉。与直接以浅红染颊的桃花妆相比，飞霞妆的红色隐约透于白粉之下，形成白里透红的妆效。"
      },
      {
        "heading": "初唐仕女图像",
        "text": "唐高祖至高宗时期的墓室壁画保存了丰富的浅红妆形象。长乐公主墓、段简璧墓及燕妃墓中的仕女，均可见淡施胭脂的面容。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-5 浅红妆图像。论文所列例证，不代表该样式仅在此时期流行。 若无确切原图，轮廓与色彩属解释性复原。 论文说明图像难以确分桃花妆和飞霞妆；本项目依据文字复原，不将候选画面确认为飞霞妆。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第23-24页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_146.png",
        "title": "浅淡红妆仕女",
        "name": "浅淡红妆仕女"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M004": {
    "id": "TANG_V2_M004",
    "name": "圆形红晕妆",
    "category": "胭脂",
    "groupLabel": "面妆",
    "period": "初唐；武周前后",
    "summary": "双颊圆形红晕，边缘较明确",
    "intro": [
      {
        "heading": "双颊圆晕",
        "text": "圆形红晕将胭脂集中于颧骨附近，形成边缘较清晰的两团红色，与自然晕开的浅红妆形成对照。"
      },
      {
        "heading": "从初唐到武周",
        "text": "李思摩墓、房龄公主墓及李凤墓的壁画中，已经出现双颊涂红色圆形的侍女。武周前后的吐鲁番阿斯塔那彩绘女俑和《伏羲女娲图》仍可见这种妆饰。中唐元稹《莺莺传》以“双脸断红”描绘女子的面容，也令人联想到两颊轮廓分明的红晕。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-6至3-8；图3-30。论文所列例证，不代表该样式仅在此时期流行。；本次主要图像参考：Z/pdf032_02.png；Z/pdf033_01.png；Z/pdf033_02.png；Z/pdf049_01.png（公开许可仍待核）。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第24-25,41页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_649.png",
        "title": "李思摩墓持扇侍女",
        "name": "李思摩墓持扇侍女"
      },
      {
        "src": "assets/tang/evidence/checked/zhu_152.png",
        "title": "房龄公主墓圆形红晕妆",
        "name": "房龄公主墓圆形红晕妆"
      },
      {
        "src": "assets/tang/evidence/checked/zhu_153.png",
        "title": "房龄公主墓圆形红晕妆",
        "name": "房龄公主墓圆形红晕妆"
      },
      {
        "src": "assets/tang/evidence/checked/zhu_151.png",
        "title": "李凤墓圆形红晕妆",
        "name": "李凤墓圆形红晕妆"
      },
      {
        "src": "assets/tang/evidence/checked/zhu_272.png",
        "title": "圆形红晕妆",
        "name": "圆形红晕妆"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M005": {
    "id": "TANG_V2_M005",
    "name": "红妆1",
    "category": "胭脂",
    "groupLabel": "面妆",
    "period": "初唐",
    "summary": "额际、眼睑、双颊、下颌施红",
    "intro": [
      {
        "heading": "多处点染的红妆",
        "text": "初唐女性施胭脂的部位不只限于脸颊，还包括额际、眼睑及下颌。贞观二十一年（647年）李思摩墓西壁《乐伎图》中的女伎，额际、上下眼睑、两颊和下颌均有红彩，是初唐多部位施红的典型图像。红色沿面部不同区域分布，与底妆共同形成鲜明层次。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第26页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_645.png",
        "title": "李思摩墓《乐伎图》红妆女伎",
        "name": "李思摩墓《乐伎图》红妆女伎"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M006": {
    "id": "TANG_V2_M006",
    "name": "红妆2",
    "category": "胭脂",
    "groupLabel": "面妆",
    "period": "初唐",
    "summary": "眼睑、脸颊与下颌局部点染",
    "intro": [
      {
        "heading": "眼颊与下颌",
        "text": "新城公主墓（663年）壁画中的女侍，在眼睑、脸颊及下颌点染胭脂。与李思摩墓女伎多处施红的妆面相比，这一妆式省去了额际着色，保留眼周、双颊与下颌的红色，使额部与面部下方形成明暗和色彩的对比。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第26页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_158.png",
        "title": "新城公主墓点胭脂女侍",
        "name": "新城公主墓点胭脂女侍"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M007": {
    "id": "TANG_V2_M007",
    "name": "红妆3",
    "category": "胭脂",
    "groupLabel": "面妆",
    "period": "初唐",
    "summary": "脸颊与眼睑浅施红色",
    "intro": [
      {
        "heading": "眼颊浅染",
        "text": "长乐公主墓（643年）甬道东壁《群侍图》中的女侍，以眼睑及双颊浅施胭脂，面部其他区域保持清淡。这种红彩范围较小、色调轻柔的妆面，与初唐墓葬壁画中常见的淡妆相呼应，展现出红妆在浓淡和着色部位上的细微变化。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第26页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_159.png",
        "title": "长乐公主墓淡施胭脂仕女",
        "name": "长乐公主墓淡施胭脂仕女"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M025": {
    "id": "TANG_V2_M025",
    "name": "红妆4",
    "category": "胭脂",
    "groupLabel": "面妆",
    "period": "武周前后",
    "summary": "红晕扩展至鼻翼与眼眶",
    "intro": [
      {
        "heading": "红晕扩展",
        "text": "武周前后，红妆的着色范围逐渐扩大。韦浩墓花鸟仕女图中的女子，红晕从双颊延展至鼻翼、眼眶附近，色彩衔接较为自然。与初唐集中点染眼颊或绘成圆形的红晕相比，这种妆面覆盖范围更广。同期图像中还可见胭脂延至颈部的形式。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第39-40页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_265.png",
        "title": "韦浩墓红妆仕女",
        "name": "韦浩墓红妆仕女"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M027": {
    "id": "TANG_V2_M027",
    "name": "酒晕妆",
    "category": "胭脂",
    "groupLabel": "面妆",
    "period": "武周前后；盛唐",
    "summary": "大片浓红晕染，似酒后泛红",
    "intro": [
      {
        "heading": "浓艳如酒晕",
        "text": "《妆台记》以浓红者为酒晕妆。施白粉后在双颊染以浓重胭脂，呈现如饮酒后泛红的色泽。胭脂可以与朱砂调成深红，也可以和白粉调成较浅的粉红，形成浓淡层次。"
      },
      {
        "heading": "武周至盛唐",
        "text": "阿斯塔那187号墓《弈棋仕女图》及230号墓《舞乐屏风图》都保存了浓艳红妆的形象。《弈棋仕女图》中侍女颧骨处红色浓重，向外及眼窝逐渐变淡。唐玄宗时期的仕女图像仍可见酒晕妆。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-29、3-48。论文所列例证，不代表该样式仅在此时期流行。；本次主要图像参考：Z/pdf048_03.png；Z/pdf060_01.png（公开许可仍待核）。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第39-40,51-52页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_266.png",
        "title": "酒晕妆仕女",
        "name": "酒晕妆仕女"
      },
      {
        "src": "assets/tang/evidence/checked/zhu_351.png",
        "title": "酒晕妆仕女",
        "name": "酒晕妆仕女"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M062": {
    "id": "TANG_V2_M062",
    "name": "额黄",
    "category": "额黄",
    "groupLabel": "面饰",
    "period": "中唐",
    "summary": "额部涂黄的数字示意，沿用已确认的额黄造型。论文第67页还讨论额部与两颊施黄粉；此互动只表示额部涂黄，非两颊黄妆的复原。",
    "intro": [
      {
        "heading": "额间施黄",
        "text": "额黄是在前额涂施黄色妆料的妆饰。黄色与白粉底妆、深色眉黛及红色面饰形成对照，是古代女性面妆中富有特色的色彩组合。"
      },
      {
        "heading": "诗文中的黄妆",
        "text": "唐代以前已有女子额间施黄的文学记载，《木兰诗》有“对镜帖花黄”。卢照邻《长安古意》以“鸦黄粉白”描写唐代女性妆面，温庭筠词中也屡见额黄的意象。黄色妆饰既可表现为额间涂染，也可与其他装饰配合。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第67页"
    },
    "images": [],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M008": {
    "id": "TANG_V2_M008",
    "name": "柳叶眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "初唐；盛唐；中唐；晚唐",
    "summary": "细长、两端渐尖",
    "intro": [
      {
        "heading": "",
        "text": "柳叶眉细长舒展，两端渐尖。初唐墓室壁画延续细眉风尚，以柳叶比眉亦是古典诗歌常见的写法。徐贤妃《赋得北方有佳人》以柳叶与桃花描绘眉颊相映的女子形象。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-12、3-55、3-68、3-74。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第32,57,66,69页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_221.png",
        "title": "柳叶眉仕女",
        "name": "柳叶眉仕女"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M009": {
    "id": "TANG_V2_M009",
    "name": "月眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "初唐；盛唐",
    "summary": "弯如月形，较柳叶眉宽",
    "intro": [
      {
        "heading": "",
        "text": "月眉又称却月眉，眉身较柳叶眉宽短，弯曲如月，两端收尖。《步辇图》宫女以及李寿墓等墓葬图像中的女性可见此类眉形，是初唐眉式由细向阔发展的重要例证。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-13、3-56。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第32-33,57-58页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_225.png",
        "title": "月眉仕女",
        "name": "月眉仕女"
      },
      {
        "src": "assets/tang/evidence/checked/zhu_226.png",
        "title": "月眉仕女",
        "name": "月眉仕女"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M010": {
    "id": "TANG_V2_M010",
    "name": "短细平眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "初唐",
    "summary": "短细且平直",
    "intro": [
      {
        "heading": "",
        "text": "贞观十四年（640年）杨温墓的侍女多绘短而细的平直眉。眉线近于水平，弧度轻微，在初唐细长眉风尚中形成另一种简洁的眉部轮廓。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-14 杨温墓。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第33页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_231.png",
        "title": "杨温墓平直眉仕女",
        "name": "杨温墓平直眉仕女"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M011": {
    "id": "TANG_V2_M011",
    "name": "倒八字眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "初唐",
    "summary": "眉尾上斜，区别于低颦八字眉",
    "intro": [
      {
        "heading": "",
        "text": "显庆三年（658年）执失奉节墓壁画的红衣舞女，双眉从内侧向外斜挑，形成倒八字的走势。上扬的眉尾与眼部凤梢相呼应，使眉眼轮廓更为鲜明。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-15 执失奉节墓。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第33页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_230.png",
        "title": "执失奉节墓倒八字眉仕女",
        "name": "执失奉节墓倒八字眉仕女"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M012": {
    "id": "TANG_V2_M012",
    "name": "粗弯眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "初唐",
    "summary": "宽而弯曲",
    "intro": [
      {
        "heading": "",
        "text": "乾封二年（667年）韦贵妃墓中的仕女眉身宽厚而弯曲，宽度超过一般月眉。这类粗弯眉显示出初唐后期眉式逐渐增宽的变化。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-16 韦贵妃墓。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第33页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_232.png",
        "title": "韦贵妃墓粗眉女侍",
        "name": "韦贵妃墓粗眉女侍"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M013": {
    "id": "TANG_V2_M013",
    "name": "翘尾细眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "初唐",
    "summary": "细眉尾端上翘",
    "intro": [
      {
        "heading": "",
        "text": "上元二年（675年）阿史那忠墓捧包裹女侍的眉身细长，末端微向上翘。纤细的线条延续初唐长眉的特点，上挑的收尾则丰富了细眉的形态。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-17 阿史那忠墓。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第33页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_233.png",
        "title": "阿史那忠墓翘尾眉女侍",
        "name": "阿史那忠墓翘尾眉女侍"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M028": {
    "id": "TANG_V2_M028",
    "name": "近心眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "武周前后",
    "summary": "浓密粗阔、眉头靠近",
    "intro": [
      {
        "heading": "",
        "text": "武周前后流行浓密阔眉，《弈棋仕女图》中的女子双眉粗阔，两眉内端相互靠近，形成紧凑的眉间构图。浓黑眉色与面颊红妆、眉间花钿相互映衬。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-31 弈棋仕女图。论文所列例证，不代表该样式仅在此时期流行。 按用户确认采用论文名称；原文件名不变。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第41-42页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_276.png",
        "title": "《弈棋仕女图》近心眉",
        "name": "《弈棋仕女图》近心眉"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M029": {
    "id": "TANG_V2_M029",
    "name": "远心眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "武周前后",
    "summary": "中段宽厚、眉梢渐尖",
    "intro": [
      {
        "heading": "",
        "text": "永泰公主墓秉烛宫女的眉身较宽，眉梢收尖，两眉间保留较宽的距离。武周前后的阔眉在眉头位置、眉身宽窄及收尾形态上呈现多样变化。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-32 永泰公主墓。论文所列例证，不代表该样式仅在此时期流行。 按用户确认采用论文名称；原文件名不变。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第41-42页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_277.png",
        "title": "永泰公主墓远心眉",
        "name": "永泰公主墓远心眉"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M030": {
    "id": "TANG_V2_M030",
    "name": "上挑阔眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "武周前后",
    "summary": "眉头尖、眉梢宽而上挑",
    "intro": [
      {
        "heading": "",
        "text": "永泰公主墓壁画所见阔眉中，有眉头尖细、外端较宽的上扬样式。宽厚的眉梢改变了早期细长眉的轮廓，体现武周前后眉式对宽度与走势的讲究。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-33 永泰公主墓。论文所列例证，不代表该样式仅在此时期流行。 按用户确认采用论文名称；原文件名不变。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第41-42页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_278.png",
        "title": "永泰公主墓上挑阔眉",
        "name": "永泰公主墓上挑阔眉"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M031": {
    "id": "TANG_V2_M031",
    "name": "分梢上翘眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "武周前后",
    "summary": "眉梢上挑且分梢",
    "intro": [
      {
        "heading": "",
        "text": "《舞乐屏风图》中的仕女眉头斜向下，眉梢向上并呈分叉状。此式在粗阔眉基础上着重处理眉尾，使眉线与上扬的眼部线条形成呼应。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-34 舞乐屏风图。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第43页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_282.png",
        "title": "《舞乐屏风图》分梢上翘眉",
        "name": "《舞乐屏风图》分梢上翘眉"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M032": {
    "id": "TANG_V2_M032",
    "name": "勾头翘尾眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "武周前后",
    "summary": "眉头圆而下勾，眉尾向上",
    "intro": [
      {
        "heading": "",
        "text": "薛氏墓双环髻侍女的眉式较短而上翘，眉头下勾、眉身粗厚。它以眉头和眉尾方向的变化，呈现武周前后阔眉中的一种富有辨识度的轮廓。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-35 薛氏墓。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第43页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_283.png",
        "title": "薛氏墓勾头翘尾眉",
        "name": "薛氏墓勾头翘尾眉"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M033": {
    "id": "TANG_V2_M033",
    "name": "双尖阔眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "武周前后",
    "summary": "两端尖、中段浓阔",
    "intro": [
      {
        "heading": "",
        "text": "懿德太子墓执扇仕女图中的眉形两端较尖、中段宽阔，如收尖的叶片。眉身的宽度与两端的细尖形成鲜明对比，是武周前后阔眉造型的例证。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-36 懿德太子墓。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第43页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_284.png",
        "title": "懿德太子墓执扇仕女双尖阔眉",
        "name": "懿德太子墓执扇仕女双尖阔眉"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M034": {
    "id": "TANG_V2_M034",
    "name": "头尾分梢眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "武周前后",
    "summary": "两端较宽并分梢",
    "intro": [
      {
        "heading": "",
        "text": "永泰公主墓壁画中的仕女可见眉头、眉尾均有分梢的样式。眉线不再只是连续的单一弧线，而在两端作细致变化，显示这一时期画眉造型的丰富性。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-37 永泰公主墓。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第44页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_288.png",
        "title": "永泰公主墓头尾分梢眉",
        "name": "永泰公主墓头尾分梢眉"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M008__2": {
    "id": "TANG_V2_M008",
    "name": "柳叶眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "初唐；盛唐；中唐；晚唐",
    "summary": "细长、两端渐尖",
    "intro": [
      {
        "heading": "",
        "text": "盛唐仕女图像中仍可见柳叶形细眉。与桂叶眉等短阔眉相比，这类眉线更加修长，眉身曲线平缓、两端收尖。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-12、3-55、3-68、3-74。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第32,57,66,69页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_385.png",
        "title": "柳叶眉女性",
        "name": "柳叶眉女性"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M009__2": {
    "id": "TANG_V2_M009",
    "name": "月眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "初唐；盛唐",
    "summary": "弯如月形，较柳叶眉宽",
    "intro": [
      {
        "heading": "",
        "text": "武惠妃石椁线刻中的侍女保存了弯月形眉式。月眉以弧形眉身和收尖的眉头、眉尾为特点，在盛唐长眉、阔眉等多种眉式中仍占有一席之地。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-13、3-56。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第32-33,57-58页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_391.png",
        "title": "武惠妃石椁线刻月眉",
        "name": "武惠妃石椁线刻月眉"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M046": {
    "id": "TANG_V2_M046",
    "name": "桂叶眉1",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "盛唐",
    "summary": "短阔浓厚，近叶形，中唐可作圆厚变体",
    "intro": [
      {
        "heading": "",
        "text": "莫高窟第45窟女供养人的眉形短阔浓密，轮廓如叶片。唐玄宗时期，短阔眉与细长蛾眉均见于仕女图像，桂叶状的眉形尤能突出眉身的宽度。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第56页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_379.png",
        "title": "莫高窟第45窟桂叶眉女供养人",
        "name": "莫高窟第45窟桂叶眉女供养人"
      },
      {
        "src": "assets/tang/evidence/checked/zhu_380.png",
        "title": "莫高窟第45窟桂叶眉女供养人",
        "name": "莫高窟第45窟桂叶眉女供养人"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M047": {
    "id": "TANG_V2_M047",
    "name": "细长蛾眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "盛唐",
    "summary": "细长弯曲，形似蛾须",
    "intro": [
      {
        "heading": "",
        "text": "《捣练图》中的仕女可见纤细而稍带弧度的蛾眉，眉色较淡，线条如蛾须舒展。盛唐眉式在短阔浓眉之外，也保留了细长柔和的眉形。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-54 捣练图。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第56-57页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_384.png",
        "title": "《捣练图》细长蛾眉",
        "name": "《捣练图》细长蛾眉"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M048": {
    "id": "TANG_V2_M048",
    "name": "远山眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "盛唐",
    "summary": "淡色平缓、如远山横卧",
    "intro": [
      {
        "heading": "",
        "text": "远山眉以淡色和平缓轮廓见长，宛如远山横卧。《捣练图》仕女及武惠妃石椁线刻男装侍女均可见这类眉式。远山的意象早已见于古代对女子眉目的描写。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-57、3-58。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第58页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_389.png",
        "title": "《捣练图》远山眉",
        "name": "《捣练图》远山眉"
      },
      {
        "src": "assets/tang/evidence/checked/zhu_390.png",
        "title": "武惠妃石椁远山眉",
        "name": "武惠妃石椁远山眉"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M008__3": {
    "id": "TANG_V2_M008",
    "name": "柳叶眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "初唐；盛唐；中唐；晚唐",
    "summary": "细长、两端渐尖",
    "intro": [
      {
        "heading": "",
        "text": "《调琴啜茗图》中的仕女眉线细长，延续了以柳叶形容女子眉目的传统。中唐除短阔眉、八字眉外，仍可见清秀的长眉造型。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-12、3-55、3-68、3-74。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第32,57,66,69页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_436.png",
        "title": "《调琴啜茗图》细长眉",
        "name": "《调琴啜茗图》细长眉"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M058": {
    "id": "TANG_V2_M058",
    "name": "桂叶眉2",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "中唐",
    "summary": "短阔圆润，有浓淡层次",
    "intro": [
      {
        "heading": "",
        "text": "《簪花仕女图》中仕女的眉身短阔，色泽具有浓淡层次，眉梢上倾。中唐图像中的短阔眉延续了盛唐宽眉的造型传统，并在眉身长度、弧度与着色上形成变化。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第63-65页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_431.png",
        "title": "《簪花仕女图》桂叶阔眉",
        "name": "《簪花仕女图》桂叶阔眉"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M059": {
    "id": "TANG_V2_M059",
    "name": "八字低眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "中唐；晚唐",
    "summary": "眉头高、眉尾下倾，晚唐更近八字",
    "intro": [
      {
        "heading": "",
        "text": "八字低眉以内侧较高、眉尾低垂为特点。白居易《时世妆》写“双眉画作八字低”，与元和年间的妆饰风尚相联系。赵逸公墓壁画保存了此类眉式的形象。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-67 赵逸公墓；3-72 宫乐图。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第65,68-69页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_432.png",
        "title": "赵逸公墓八字眉仕女",
        "name": "赵逸公墓八字眉仕女"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M008__4": {
    "id": "TANG_V2_M008",
    "name": "柳叶眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "初唐；盛唐；中唐；晚唐",
    "summary": "细长、两端渐尖",
    "intro": [
      {
        "heading": "",
        "text": "莫高窟第144窟的女供养人及婢女可见柳叶状细长眉。晚唐宽长眉、八字低眉与这类细眉共同构成多样的眉式风尚。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-12、3-55、3-68、3-74。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第32,57,66,69页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_454.png",
        "title": "莫高窟细长眉女供养人",
        "name": "莫高窟细长眉女供养人"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M059__2": {
    "id": "TANG_V2_M059",
    "name": "八字低眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "中唐；晚唐",
    "summary": "眉头高、眉尾下倾，晚唐更近八字",
    "intro": [
      {
        "heading": "",
        "text": "晚唐《宫乐图》中的宫女可见两眉内高外低的眉式。此类八字低颦眉与中唐元和年间诗文所述的八字低眉相近，显示低垂眉尾的造型在后期图像中的延续。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-67 赵逸公墓；3-72 宫乐图。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第65,68-69页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_451.png",
        "title": "《宫乐图》八字眉宫女",
        "name": "《宫乐图》八字眉宫女"
      },
      {
        "src": "assets/tang/evidence/checked/zhu_452.png",
        "title": "《宫乐图》八字眉宫女",
        "name": "《宫乐图》八字眉宫女"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M067": {
    "id": "TANG_V2_M067",
    "name": "粗阔长眉",
    "category": "眉妆",
    "groupLabel": "眉眼妆",
    "period": "晚唐",
    "summary": "宽且长的眉形",
    "intro": [
      {
        "heading": "",
        "text": "晚唐图像中仍可见宽厚而较长的眉式，眉身浓重、横向延伸，与短阔眉形成不同的轮廓。敦煌壁画中同时保存了细长眉等其他类型，反映晚唐眉式的多样性。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图3-73。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第69页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_453.png",
        "title": "粗阔长眉仕女",
        "name": "粗阔长眉仕女"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M014": {
    "id": "TANG_V2_M014",
    "name": "凤梢1",
    "category": "眼妆",
    "groupLabel": "眉眼妆",
    "period": "初唐；中唐",
    "summary": "黑色上眼线向外上方延长",
    "intro": [
      {
        "heading": "",
        "text": "初唐眼妆重在描绘上眼睑，古称凤梢、眼梢。段简璧墓《二仕女图》中的持扇侍女，上眼线沿眼角直斜向上延伸，形成细长上扬的眼部轮廓。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第34,66页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_644.png",
        "title": "段简璧墓直斜向上凤梢",
        "name": "段简璧墓直斜向上凤梢"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M015": {
    "id": "TANG_V2_M015",
    "name": "凤梢2",
    "category": "眼妆",
    "groupLabel": "眉眼妆",
    "period": "初唐；中唐",
    "summary": "眼尾弯曲微翘",
    "intro": [
      {
        "heading": "",
        "text": "阿史那忠墓捧包裹女侍及安元寿墓持扇侍女的上眼线，末端略带弧度并向上翘起。与直斜上扬的凤梢相比，这类眼线更强调眼角收尾的曲折。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第34,66页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_643.png",
        "title": "尾端翘起的凤梢",
        "name": "尾端翘起的凤梢"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M016": {
    "id": "TANG_V2_M016",
    "name": "眼妆1",
    "category": "眼妆",
    "groupLabel": "眉眼妆",
    "period": "初唐",
    "summary": "眼睛上下染绯红",
    "intro": [
      {
        "heading": "",
        "text": "初唐李思摩墓壁画中的持团扇侍女，在眼睛上下点染绯红，眼周红色与双颊的圆形红晕相呼应。这样的眼妆在深色凤梢之外增添了红彩层次。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第34-35页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_649.png",
        "title": "李思摩墓持扇侍女",
        "name": "李思摩墓持扇侍女"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M035": {
    "id": "TANG_V2_M035",
    "name": "凤梢3",
    "category": "眼妆",
    "groupLabel": "眉眼妆",
    "period": "武周前后",
    "summary": "眉下白线与深色眼线对比，眼皮淡红渐白",
    "intro": [
      {
        "heading": "",
        "text": "武周前后，《舞乐屏风图》和《弈棋仕女图》中的女子可见深色上眼线、眉下白线及眼皮淡红晕染的组合。白色线条衬出深黑凤梢，淡红向上过渡至粉白，与浓红脸颊形成对照。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第46-47页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_276.png",
        "title": "《弈棋仕女图》仕女眼部",
        "name": "《弈棋仕女图》仕女眼部"
      },
      {
        "src": "assets/tang/evidence/checked/zhu_282.png",
        "title": "《舞乐屏风图》仕女眼部",
        "name": "《舞乐屏风图》仕女眼部"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M050": {
    "id": "TANG_V2_M050",
    "name": "眼妆2",
    "category": "眼妆",
    "groupLabel": "眉眼妆",
    "period": "盛唐",
    "summary": "眼周大面积淡紫或红色",
    "intro": [
      {
        "heading": "",
        "text": "唐玄宗时期的眼妆仍重视细长深黑的凤梢，同时扩大眼周红紫色妆料的着色范围。唐让皇帝惠陵壁画中的仕女保存了眼部涂红的形象，眼周色彩与面部红妆相衔接。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第59页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_396.png",
        "title": "唐让皇帝陵眼部涂红仕女",
        "name": "唐让皇帝陵眼部涂红仕女"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M018": {
    "id": "TANG_V2_M018",
    "name": "唇妆1",
    "category": "唇妆",
    "groupLabel": "唇妆",
    "period": "初唐",
    "summary": "执失奉节墓（658年）壁画女子在唇部只点一个红色圆点，不画满原唇。",
    "intro": [
      {
        "heading": "",
        "text": "初唐执失奉节墓壁画所见女子唇部中央点有小圆点状朱色，着色范围小于原有唇形。以局部点朱缩小嘴唇的视觉轮廓，是早期唐代小口妆饰的一个例子。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第35页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_230.png",
        "title": "执失奉节墓舞女壁画局部",
        "name": "执失奉节墓舞女壁画局部"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M036": {
    "id": "TANG_V2_M036",
    "name": "唇妆1",
    "category": "唇妆",
    "groupLabel": "唇妆",
    "period": "武周前后",
    "summary": "图3-38《舞乐屏风图》：上唇两个小峰，下唇为圆弧，两侧略描红角，整体如花朵。",
    "intro": [
      {
        "heading": "",
        "text": "武周前后《舞乐屏风图》舞姬的唇形较为丰润：上唇有两个小峰，下唇呈圆弧，两端略带红角，整体如花朵初开。与初唐单纯点朱的小口相比，这类唇形的轮廓更为丰富。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第47页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_282.png",
        "title": "《舞乐屏风图》仕女局部",
        "name": "《舞乐屏风图》仕女局部"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M037": {
    "id": "TANG_V2_M037",
    "name": "唇妆2",
    "category": "唇妆",
    "groupLabel": "唇妆",
    "period": "武周前后",
    "summary": "图3-39《弈棋仕女图》：上下两唇呈娇小花瓣形；孟可第14页亦称类似造型为蝴蝶唇。",
    "intro": [
      {
        "heading": "",
        "text": "《弈棋仕女图》中的女性将上下唇点画成娇小的花瓣状，朱色集中在唇部中央，呈现如口衔梅花的效果。武周前后的仕女唇妆在小巧之外，亦着重表现花瓣般的曲线。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第47页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_276.png",
        "title": "《弈棋仕女图》仕女局部",
        "name": "《弈棋仕女图》仕女局部"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M051": {
    "id": "TANG_V2_M051",
    "name": "唇妆1",
    "category": "唇妆",
    "groupLabel": "唇妆",
    "period": "盛唐",
    "summary": "朱圆圆论文第60页图3-61从左至右第1个手绘典型唇形。按图形重新绘制；编号仅用于互动识别，原论文未逐个命名。",
    "intro": [
      {
        "heading": "",
        "text": "盛唐小口妆常以朱色突出唇部中央，并通过收束两侧轮廓改变原有唇形。张萱《捣练图》中的女子多见上唇略带弧度、下唇半圆的绯红小嘴，呈现当时细致的点唇风尚。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第59—60页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_384.png",
        "title": "《捣练图》仕女局部",
        "name": "《捣练图》仕女局部"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M052": {
    "id": "TANG_V2_M052",
    "name": "唇妆2",
    "category": "唇妆",
    "groupLabel": "唇妆",
    "period": "盛唐",
    "summary": "朱圆圆论文第60页图3-61从左至右第2个手绘典型唇形。按图形重新绘制；编号仅用于互动识别，原论文未逐个命名。",
    "intro": [
      {
        "heading": "",
        "text": "盛唐唇妆喜以花瓣、花蕾般的轮廓塑造小口。唇峰与唇珠的变化使朱色集中于中央，形成娇小的唇形。岑参《醉戏窦子美人》中的“朱唇一点桃花殷”，描绘了点朱小口的文学意象。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第59—60页"
    },
    "images": [],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M053": {
    "id": "TANG_V2_M053",
    "name": "唇妆3",
    "category": "唇妆",
    "groupLabel": "唇妆",
    "period": "盛唐",
    "summary": "朱圆圆论文第60页图3-61从左至右第3个手绘典型唇形。按图形重新绘制；编号仅用于互动识别，原论文未逐个命名。",
    "intro": [
      {
        "heading": "",
        "text": "盛唐的点唇式样并不单一，唇色亦有深浅区别。唐让皇帝惠陵壁画中的女郎，唇部浅桃红与下唇中央较深的红色相配，以色泽变化表现小巧的嘴唇。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第59—60页"
    },
    "images": [],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M054": {
    "id": "TANG_V2_M054",
    "name": "唇妆4",
    "category": "唇妆",
    "groupLabel": "唇妆",
    "period": "盛唐",
    "summary": "朱圆圆论文第60页图3-61从左至右第4个手绘典型唇形。按图形重新绘制；编号仅用于互动识别，原论文未逐个命名。",
    "intro": [
      {
        "heading": "",
        "text": "盛唐仕女唇部的着色常集中于唇心，上下唇的弧度和唇峰可以形成不同的花瓣状轮廓。敦煌壁画中亦可见弯月状、菱角状等多样唇式。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第59—60页"
    },
    "images": [],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M060": {
    "id": "TANG_V2_M060",
    "name": "乌膏唇",
    "category": "唇妆",
    "groupLabel": "唇妆",
    "period": "中唐；晚唐",
    "summary": "白居易《时世妆》记乌膏注唇唇似泥。乌膏唇为深暗近黑的唇色，非固定唇形；互动仅复用已验收唇形作色彩示意，不能声称为某件史料的准确色相或轮廓。",
    "intro": [
      {
        "heading": "乌膏点唇",
        "text": "乌膏唇以深暗近黑的唇色为特色，与常见的朱红唇妆形成鲜明对比。"
      },
      {
        "heading": "元和时世妆",
        "text": "白居易《时世妆》描写“乌膏注唇唇似泥，双眉画作八字低”，将乌唇与低颦的眉式联系起来。《新唐书·五行志》也记载元和末妇女以乌膏注唇的风尚。深色唇妆与赭面等装饰一起构成中唐一度流行的时世妆。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：白居易时世妆；新唐书五行志。论文所列例证，不代表该样式仅在此时期流行。 若无确切原图，轮廓与色彩属解释性复原。 仅色彩示意，复用通过验收的唇形；无新增独立轮廓。",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第61-62,71页"
    },
    "images": [],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M019": {
    "id": "TANG_V2_M019",
    "name": "花钿1",
    "category": "花钿",
    "groupLabel": "面饰",
    "period": "初唐",
    "summary": "眉间单一小圆点",
    "intro": [
      {
        "heading": "",
        "text": "圆点形花钿以一枚小圆形纹样点饰额间。初唐墓葬图像中已可见这样的简洁额饰，与浅红妆及细眉搭配。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第35-36页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_246.png",
        "title": "圆点形花钿",
        "name": "圆点形花钿"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M020": {
    "id": "TANG_V2_M020",
    "name": "花钿2",
    "category": "花钿",
    "groupLabel": "面饰",
    "period": "初唐；盛唐",
    "summary": "额间水滴状图案",
    "intro": [
      {
        "heading": "",
        "text": "水滴形纹样上端收尖、下端圆润，初唐墓葬壁画与《捣练图》中的仕女额饰均可见这类轮廓。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第36,60页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_230.png",
        "title": "执失奉节墓倒八字眉仕女",
        "name": "执失奉节墓倒八字眉仕女"
      },
      {
        "src": "assets/tang/evidence/checked/zhu_402.png",
        "title": "《捣练图》水滴形花钿",
        "name": "《捣练图》水滴形花钿"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M021": {
    "id": "TANG_V2_M021",
    "name": "花钿3",
    "category": "花钿",
    "groupLabel": "面饰",
    "period": "初唐；武周前后",
    "summary": "扇面形纹样",
    "intro": [
      {
        "heading": "",
        "text": "扇面形花钿由下向上舒展，形似展开的小扇。初唐至武周前后的仕女图像中均有相近的额间纹样。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第36,48页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_247.png",
        "title": "扇形花钿",
        "name": "扇形花钿"
      },
      {
        "src": "assets/tang/evidence/checked/zhu_333.png",
        "title": "扇形花钿",
        "name": "扇形花钿"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M022": {
    "id": "TANG_V2_M022",
    "name": "花钿4",
    "category": "花钿",
    "groupLabel": "面饰",
    "period": "初唐",
    "summary": "盛开花朵状纹样",
    "intro": [
      {
        "heading": "",
        "text": "花朵形花钿以花心和周围花瓣构成纹样。初唐壁画《侍奉女主图》中的女主人额间可见花朵状装饰。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第36-37页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_642.png",
        "title": "花朵形花钿",
        "name": "花朵形花钿"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M038": {
    "id": "TANG_V2_M038",
    "name": "花钿5",
    "category": "花钿",
    "groupLabel": "面饰",
    "period": "武周前后",
    "summary": "蓝色桃形内饰黄心红瓣小花",
    "intro": [
      {
        "heading": "",
        "text": "《弈棋仕女图》中手执棋子的女子额间绘有蓝色桃形纹样，内饰黄心红瓣的小花。多色相配是武周前后花钿丰富多样的一个例子。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第48页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_332.png",
        "title": "桃形花钿",
        "name": "桃形花钿"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M039": {
    "id": "TANG_V2_M039",
    "name": "花钿6",
    "category": "花钿",
    "groupLabel": "面饰",
    "period": "武周前后",
    "summary": "三瓣式黄红渐染花钿，中央与两侧花瓣相连；为定稿数字设计，不是原史料同心圆的精确复原。",
    "intro": [
      {
        "heading": "",
        "text": "三瓣状纹样以黄红色相衬，突出额间的花叶形轮廓。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第48页"
    },
    "images": [],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M040": {
    "id": "TANG_V2_M040",
    "name": "花钿7",
    "category": "花钿",
    "groupLabel": "面饰",
    "period": "武周前后",
    "summary": "褐红双凤相对的简化形",
    "intro": [
      {
        "heading": "",
        "text": "武周前后图像中的花钿出现动物形纹样，凤鸟造型以相向的鸟形构成额间装饰。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第48页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_335.png",
        "title": "凤雉形花钿",
        "name": "凤雉形花钿"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M041": {
    "id": "TANG_V2_M041",
    "name": "花钿8",
    "category": "花钿",
    "groupLabel": "面饰",
    "period": "武周前后",
    "summary": "类似羽毛的细长纹样",
    "intro": [
      {
        "heading": "",
        "text": "羽毛形花钿以细长纹样装点前额，武周前后图像中可见此类较为繁复的造型。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第48-49页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_339.png",
        "title": "羽毛形花钿",
        "name": "羽毛形花钿"
      },
      {
        "src": "assets/tang/evidence/checked/zhu_340.png",
        "title": "羽毛形花钿",
        "name": "羽毛形花钿"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M056": {
    "id": "TANG_V2_M056",
    "name": "花钿9",
    "category": "花钿",
    "groupLabel": "面饰",
    "period": "盛唐",
    "summary": "花瓣形小额饰",
    "intro": [
      {
        "heading": "",
        "text": "《捣练图》仕女的额间可见小巧花瓣形装饰，纹样简洁，与盛唐细致的眉唇妆饰相配。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第60页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_401.png",
        "title": "《捣练图》花瓣形花钿",
        "name": "《捣练图》花瓣形花钿"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M064": {
    "id": "TANG_V2_M064",
    "name": "花钿10",
    "category": "花钿",
    "groupLabel": "面饰",
    "period": "中唐",
    "summary": "金黄色额间花饰",
    "intro": [
      {
        "heading": "",
        "text": "《簪花仕女图》中的仕女额间可见金色花饰。金色额饰与白粉底妆、深色眉黛相互映衬。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第67页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_441.png",
        "title": "《簪花仕女图》金钿",
        "name": "《簪花仕女图》金钿"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M073": {
    "id": "TANG_V2_M073",
    "name": "花钿11",
    "category": "花钿",
    "groupLabel": "面饰",
    "period": "晚唐",
    "summary": "四瓣花形",
    "intro": [
      {
        "heading": "",
        "text": "晚唐敦煌壁画女供养人的面饰可见花瓣形花钿，花卉纹样继续用于额间装点。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第72页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_468.png",
        "title": "莫高窟梅花形花钿女供养人",
        "name": "莫高窟梅花形花钿女供养人"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M023": {
    "id": "TANG_V2_M023",
    "name": "面靥1",
    "category": "面靥",
    "groupLabel": "面饰",
    "period": "初唐",
    "summary": "两颊各点小圆",
    "intro": [
      {
        "heading": "",
        "text": "面靥又称妆靥、笑靥，常点于口角附近的双颊。初唐韦贵妃墓后甬道的舞蹈仕女两颊各有一个圆点，是早期圆点状面靥的例证。唐代面靥后来也出现花朵、钱形等多样纹饰。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第37页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_247.png",
        "title": "扇形花钿",
        "name": "扇形花钿"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M024": {
    "id": "TANG_V2_M024",
    "name": "斜红1",
    "category": "斜红",
    "groupLabel": "面饰",
    "period": "初唐；武周前后",
    "summary": "眼角外侧各绘月牙形红纹",
    "intro": [
      {
        "heading": "",
        "text": "斜红是绘于眼角外侧、近鬓处的红色面饰。初唐墓室壁画中的斜红多呈弦月状，杨温墓、韦贵妃墓和执失奉节墓的仕女形象均保存了面侧施红的例证。武周前后，面侧红饰又出现晕染状等不同形态。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第37,49页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_230.png",
        "title": "执失奉节墓舞女壁画局部",
        "name": "执失奉节墓舞女壁画局部"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M043": {
    "id": "TANG_V2_M043",
    "name": "斜红2",
    "category": "斜红",
    "groupLabel": "面饰",
    "period": "武周前后",
    "summary": "眼角外侧竖直胭脂红卷云纹。《伏羲女娲图》为神话图像；论文正文称卷云状斜红，图注称花钿。现有竖直双侧卷云纹为参考性数字设计，不等同原图精确复原，世俗应用未证实。",
    "intro": [
      {
        "heading": "",
        "text": "吐鲁番唐墓绢画《伏羲女娲图》中的女娲，在眼角外侧绘有卷云状纹样。其弯曲的轮廓与初唐较工整的弦月形斜红有所不同，展现唐代神话人物图像中面侧装饰的变化。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "朱圆圆《红妆黛眉——唐代仕女画面妆解读》（2016），第50页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/cloud-xiehong.webp",
        "title": "《伏羲女娲图》女娲局部",
        "name": "《伏羲女娲图》女娲局部"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M088": {
    "id": "TANG_V2_M088",
    "name": "步摇01",
    "category": "发饰",
    "groupLabel": "发饰",
    "period": "盛唐",
    "summary": "参考唐代同类器物形制的数字设计；具体实物对应待核。",
    "intro": [
      {
        "heading": "步摇之名",
        "text": "步摇以可随步履摇动的装饰得名，《释名》将其名称与垂珠的摇动联系起来。"
      },
      {
        "heading": "形制与工艺",
        "text": "步摇可在簪首或钗首设置垂坠的珠饰、金属花叶等，也有以细金属丝承托活动花饰的形制。行走时，悬饰随身体移动轻轻摇曳，成为发髻之外富有动态的装饰。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "孟可《盛世华妆——唐代女性妆饰文化研究》（2018），第26页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/妆具/tang_ref_dunhuang_buyao_01.png",
        "title": "敦煌壁画女子头饰",
        "name": "敦煌壁画女子头饰"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M103": {
    "id": "TANG_V2_M103",
    "name": "步摇02",
    "category": "发饰",
    "groupLabel": "发饰",
    "period": "盛唐",
    "summary": "参考唐代同类器物形制的数字设计；具体实物对应待核。",
    "intro": [
      {
        "heading": "步摇之名",
        "text": "步摇以可随步履摇动的装饰得名，《释名》将其名称与垂珠的摇动联系起来。"
      },
      {
        "heading": "形制与工艺",
        "text": "步摇可在簪首或钗首设置垂坠的珠饰、金属花叶等，也有以细金属丝承托活动花饰的形制。行走时，悬饰随身体移动轻轻摇曳，成为发髻之外富有动态的装饰。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "孟可《盛世华妆——唐代女性妆饰文化研究》（2018），第26页"
    },
    "images": [],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M095": {
    "id": "TANG_V2_M095",
    "name": "玉簪",
    "category": "发饰",
    "groupLabel": "发饰",
    "period": "武周前后",
    "summary": "参考玉镂雕丹凤纹簪等资料的数字设计；簪身为解释性复原。",
    "intro": [
      {
        "heading": "",
        "text": "玉簪以玉质簪身或簪首装饰发髻，兼有固定头发和装饰作用。唐代簪钗的材质多样，玉石雕刻常以禽鸟、花叶等为纹样。玉的色泽与深色发髻相映，精细的雕饰集中于露出发束的部位。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "孟可《盛世华妆——唐代女性妆饰文化研究》（2018），第23-24页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/meng_jade_hairpin.png",
        "title": "玉镂雕丹凤纹簪",
        "name": "玉镂雕丹凤纹簪"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M106": {
    "id": "TANG_V2_M106",
    "name": "簪钗01",
    "category": "发饰",
    "groupLabel": "发饰",
    "period": "未单独断代（同类史料见档案）",
    "summary": "参考同类唐代簪钗形制的数字设计；非特定器物复制。",
    "intro": [
      {
        "heading": "",
        "text": "簪钗是唐代女性常用的头饰，簪多为单股，钗多为双股。插入盘绾的发髻后，露出的簪首或钗首可饰花叶、禽鸟等纹样。唐墓出土的金银簪钗保存了多种精细工艺，中晚唐花簪、花钗的装饰性尤为丰富。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "孟可《盛世华妆——唐代女性妆饰文化研究》（2018），第23-24页"
    },
    "images": [],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M093": {
    "id": "TANG_V2_M093",
    "name": "簪钗02",
    "category": "发饰",
    "groupLabel": "发饰",
    "period": "未单独断代（同类史料见档案）",
    "summary": "参考同类唐代簪钗形制的数字设计；非特定器物复制。",
    "intro": [
      {
        "heading": "",
        "text": "簪钗是唐代女性常用的头饰，簪多为单股，钗多为双股。插入盘绾的发髻后，露出的簪首或钗首可饰花叶、禽鸟等纹样。唐墓出土的金银簪钗保存了多种精细工艺，中晚唐花簪、花钗的装饰性尤为丰富。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "张卫红《唐代女性妆具的考古学研究——以墓葬出土实物为中心》（2015），第7-16,24,59-61页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/妆具/tang_ref_shanxi_hairpins_detail_01.png",
        "title": "唐代簪钗实物",
        "name": "唐代簪钗实物"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M107": {
    "id": "TANG_V2_M107",
    "name": "簪钗03",
    "category": "发饰",
    "groupLabel": "发饰",
    "period": "未单独断代（同类史料见档案）",
    "summary": "参考同类唐代簪钗形制的数字设计；非特定器物复制。",
    "intro": [
      {
        "heading": "",
        "text": "簪钗是唐代女性常用的头饰，簪多为单股，钗多为双股。插入盘绾的发髻后，露出的簪首或钗首可饰花叶、禽鸟等纹样。唐墓出土的金银簪钗保存了多种精细工艺，中晚唐花簪、花钗的装饰性尤为丰富。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "张卫红《唐代女性妆具的考古学研究——以墓葬出土实物为中心》（2015），第7-16,24,59-61页"
    },
    "images": [],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M108": {
    "id": "TANG_V2_M108",
    "name": "簪钗04",
    "category": "发饰",
    "groupLabel": "发饰",
    "period": "未单独断代（同类史料见档案）",
    "summary": "参考同类唐代簪钗形制的数字设计；非特定器物复制。",
    "intro": [
      {
        "heading": "",
        "text": "簪钗是唐代女性常用的头饰，簪多为单股，钗多为双股。插入盘绾的发髻后，露出的簪首或钗首可饰花叶、禽鸟等纹样。唐墓出土的金银簪钗保存了多种精细工艺，中晚唐花簪、花钗的装饰性尤为丰富。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "孟可《盛世华妆——唐代女性妆饰文化研究》（2018），第23-24页"
    },
    "images": [],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M109": {
    "id": "TANG_V2_M109",
    "name": "簪钗05",
    "category": "发饰",
    "groupLabel": "发饰",
    "period": "未单独断代（同类史料见档案）",
    "summary": "参考同类唐代簪钗形制的数字设计；非特定器物复制。",
    "intro": [
      {
        "heading": "",
        "text": "簪钗是唐代女性常用的头饰，簪多为单股，钗多为双股。插入盘绾的发髻后，露出的簪首或钗首可饰花叶、禽鸟等纹样。唐墓出土的金银簪钗保存了多种精细工艺，中晚唐花簪、花钗的装饰性尤为丰富。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "孟可《盛世华妆——唐代女性妆饰文化研究》（2018），第23-24页"
    },
    "images": [],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M110": {
    "id": "TANG_V2_M110",
    "name": "簪钗06",
    "category": "发饰",
    "groupLabel": "发饰",
    "period": "未单独断代（同类史料见档案）",
    "summary": "参考同类唐代簪钗形制的数字设计；非特定器物复制。",
    "intro": [
      {
        "heading": "",
        "text": "簪钗是唐代女性常用的头饰，簪多为单股，钗多为双股。插入盘绾的发髻后，露出的簪首或钗首可饰花叶、禽鸟等纹样。唐墓出土的金银簪钗保存了多种精细工艺，中晚唐花簪、花钗的装饰性尤为丰富。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "张卫红《唐代女性妆具的考古学研究——以墓葬出土实物为中心》（2015），第7-16,24,59-61页"
    },
    "images": [],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M077": {
    "id": "TANG_V2_M077",
    "name": "半翻髻",
    "category": "发髻",
    "groupLabel": "发髻",
    "period": "初唐",
    "summary": "发束顶部向下半翻",
    "intro": [
      {
        "heading": "翻绾的发式",
        "text": "半翻髻属反绾式发髻，将发束聚于头顶，再向外翻转，顶部形似半翻的荷叶。"
      },
      {
        "heading": "初唐宫廷风尚",
        "text": "《妆台记》记载武德年间宫人梳半翻髻、反绾髻和乐游髻。乾封二年段伯阳墓的女陶俑及昭陵韦尼子墓的女立俑，可见顶部翻折的相近发式。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：昭陵韦尼子墓女俑。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "孟可《盛世华妆——唐代女性妆饰文化研究》（2018），第17页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/user_hair_7.webp",
        "title": "半翻髻女俑",
        "name": "半翻髻女俑"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M080": {
    "id": "TANG_V2_M080",
    "name": "惊鸿髻",
    "category": "发髻",
    "groupLabel": "发髻",
    "period": "武周前后",
    "summary": "两股发绾如飞鸟展翅",
    "intro": [
      {
        "heading": "展翅般的髻形",
        "text": "惊鸿髻将头发聚于头顶，分成两股向外绾结，轮廓如飞鸟展翅。马缟《中华古今注》记载魏文帝时期宫人梳惊鹄髻，保存了以鸟形命名发式的传统。"
      },
      {
        "heading": "唐代髻式",
        "text": "永泰公主墓的俑像与线刻图像可供观察此类发式。两侧外展的发束使头部轮廓不同于高耸的单髻。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：永泰公主墓陶俑与线刻壁画。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "孟可《盛世华妆——唐代女性妆饰文化研究》（2018），第17页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/user_hair_5.webp",
        "title": "惊鸿髻图像",
        "name": "惊鸿髻图像"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M083": {
    "id": "TANG_V2_M083",
    "name": "双鬟望仙髻",
    "category": "发髻",
    "groupLabel": "发髻",
    "period": "盛唐",
    "summary": "左右分股，系于头顶后分别结鬟",
    "intro": [
      {
        "heading": "结鬟的发式",
        "text": "双鬟望仙髻将头发分为左右两股，在头顶系束后分别结鬟，形成相互呼应的双鬟轮廓。"
      },
      {
        "heading": "开元年间",
        "text": "《妆台记》记载开元年间梳双鬟望仙髻。唐代墓葬壁画和线刻图像中亦可见双鬟形发式，如李爽墓线刻中的女子形象。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图五 李爽墓线刻；开元记载。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "孟可《盛世华妆——唐代女性妆饰文化研究》（2018），第19页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/user_hair_6.webp",
        "title": "双鬟望仙髻图像",
        "name": "双鬟望仙髻图像"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M084": {
    "id": "TANG_V2_M084",
    "name": "堕马髻",
    "category": "发髻",
    "groupLabel": "发髻",
    "period": "盛唐",
    "summary": "髻向一侧倾斜",
    "intro": [
      {
        "heading": "偏侧髻形",
        "text": "堕马髻将发髻绾在头部一侧，呈现似坠未坠的姿态。"
      },
      {
        "heading": "从汉至唐",
        "text": "《后汉书·梁冀传》记载孙寿作堕马髻。唐代李颀《缓歌行》以“二八蛾眉梳堕马”描写年轻女子。传张萱《虢国夫人游春图》的贵妇形象亦常被用来观察侧倾发髻，现存画卷的年代与原作关系尚有学术讨论。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：虢国夫人游春图；李颀缓歌行。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "孟可《盛世华妆——唐代女性妆饰文化研究》（2018），第19页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/user_hair_4.webp",
        "title": "堕马髻图像",
        "name": "堕马髻图像"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M097": {
    "id": "TANG_V2_M097",
    "name": "宝髻",
    "category": "发髻",
    "groupLabel": "发髻",
    "period": "盛唐",
    "summary": "发盘成元宝形，常配饰物",
    "intro": [
      {
        "heading": "宝髻与花饰",
        "text": "宝髻是华美发髻的称谓，唐代髻式研究亦以宝髻描述元宝状盘绾造型。发间可配簪钗、珠玉或花饰。"
      },
      {
        "heading": "唐诗中的盛装",
        "text": "章孝标诗中有“宝髻巧梳金翡翠”的描写，李白也写过“山花插宝髻”。诗中的宝髻常与精美的首饰和服饰相配，展现盛装时的头部装饰。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：莫高窟130窟乐庭环夫人行香图。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "孟可《盛世华妆——唐代女性妆饰文化研究》（2018），第18页"
    },
    "images": [{"src": "assets/tang/evidence/verified/baoji_local.png", "title": "《都督夫人礼佛图》局部", "name": "《都督夫人礼佛图》局部"}],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M096": {
    "id": "TANG_V2_M096",
    "name": "峨髻",
    "category": "发髻",
    "groupLabel": "发髻",
    "period": "中唐",
    "summary": "发髻高耸，参考画中高髻轮廓",
    "intro": [
      {
        "heading": "高耸的发髻",
        "text": "峨髻以发髻高耸为特点。头发经盘绾堆叠，在头顶形成向上延伸的轮廓。传周昉《簪花仕女图》中，仕女以高髻搭配簪花与其他头饰。"
      },
      {
        "heading": "诗中的峨髻",
        "text": "李贺以“金翅峨髻愁暮云”描绘高髻与金饰相配的形象。高髻与丰富的头饰构成唐代仕女图像中颇具特色的梳妆造型。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：图四 簪花仕女图。论文所列例证，不代表该样式仅在此时期流行。 断代或归属须注明研究口径。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "孟可《盛世华妆——唐代女性妆饰文化研究》（2018），第18页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/meng_high_bun.png",
        "title": "《簪花仕女图》高髻局部",
        "name": "《簪花仕女图》高髻局部"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M085": {
    "id": "TANG_V2_M085",
    "name": "抛家髻",
    "category": "发髻",
    "groupLabel": "发髻",
    "period": "晚唐",
    "summary": "《新唐书·五行志》记唐末妇人梳发两鬓抱面，状如椎髻，谓抛家髻；《宫乐图》为孟可图像参考。中唐椎髻不直接等同抛家髻。",
    "intro": [
      {
        "heading": "两鬓抱面",
        "text": "抛家髻的特征见于《新唐书·五行志》对唐末发式的记载：两鬓抱面，状如椎髻。头顶盘绾的发髻与向面部收拢的鬓发，共同形成有别于露鬓高髻的轮廓。"
      },
      {
        "heading": "中晚唐妆饰",
        "text": "白居易《时世妆》以“髻堆面赭非华风”描写元和年间的妆饰变化。抛家髻在有关中晚唐发式的研究中，常与时世妆及椎髻造型一同讨论。"
      }
    ],
    "culture": null,
    "historyChapter": "史料依据：新唐书五行志；宫乐图。论文所列例证，不代表该样式仅在此时期流行。 维持原名；有明示形态或既定素材。",
    "history": {
      "literature": "孟可《盛世华妆——唐代女性妆饰文化研究》（2018），第19-20页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/verified/paojiji_local.png",
        "title": "抛家髻图像参考",
        "name": "抛家髻图像参考"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M092": {
    "id": "TANG_V2_M092",
    "name": "簪花01",
    "category": "发饰",
    "groupLabel": "发饰",
    "period": "中唐",
    "summary": "造型取自《簪花仕女图》全卷从左至右第1位较大仕女的头顶花饰。以图像形态为参考进行数字复原；花种及画作断代不作定论。",
    "intro": [
      {
        "heading": "花饰入髻",
        "text": "簪花指在发髻上插戴花朵，既可用鲜花，也可采用仿生花饰。唐诗中有山花插髻的描写，簪花亦见于宴游等生活场景。"
      },
      {
        "heading": "仕女画中的簪花",
        "text": "传周昉《簪花仕女图》中的多位仕女在高髻顶部装饰不同花朵，花饰的轮廓与深色发髻相衬，与珠玉、钗饰共同构成盛装形象。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "孟可《盛世华妆——唐代女性妆饰文化研究》（2018），第27-28页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/flower-detail-1.png",
        "title": "《簪花仕女图》局部（传周昉绘）",
        "name": "《簪花仕女图》局部（传周昉绘）"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M100": {
    "id": "TANG_V2_M100",
    "name": "簪花02",
    "category": "发饰",
    "groupLabel": "发饰",
    "period": "中唐",
    "summary": "造型取自《簪花仕女图》全卷从左至右第3位较大仕女的头顶花饰。以图像形态为参考进行数字复原；花种及画作断代不作定论。",
    "intro": [
      {
        "heading": "花饰入髻",
        "text": "簪花指在发髻上插戴花朵，既可用鲜花，也可采用仿生花饰。唐诗中有山花插髻的描写，簪花亦见于宴游等生活场景。"
      },
      {
        "heading": "仕女画中的簪花",
        "text": "传周昉《簪花仕女图》中的多位仕女在高髻顶部装饰不同花朵，花饰的轮廓与深色发髻相衬，与珠玉、钗饰共同构成盛装形象。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "孟可《盛世华妆——唐代女性妆饰文化研究》（2018），第27-28页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/flower-detail-2.png",
        "title": "《簪花仕女图》局部（传周昉绘）",
        "name": "《簪花仕女图》局部（传周昉绘）"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M101": {
    "id": "TANG_V2_M101",
    "name": "簪花03",
    "category": "发饰",
    "groupLabel": "发饰",
    "period": "中唐",
    "summary": "造型取自《簪花仕女图》全卷从左至右第5位较大仕女的头顶花饰。以图像形态为参考进行数字复原；花种及画作断代不作定论。",
    "intro": [
      {
        "heading": "花饰入髻",
        "text": "簪花指在发髻上插戴花朵，既可用鲜花，也可采用仿生花饰。唐诗中有山花插髻的描写，簪花亦见于宴游等生活场景。"
      },
      {
        "heading": "仕女画中的簪花",
        "text": "传周昉《簪花仕女图》中的多位仕女在高髻顶部装饰不同花朵，花饰的轮廓与深色发髻相衬，与珠玉、钗饰共同构成盛装形象。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "孟可《盛世华妆——唐代女性妆饰文化研究》（2018），第27-28页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/flower-detail-3.png",
        "title": "《簪花仕女图》局部（传周昉绘）",
        "name": "《簪花仕女图》局部（传周昉绘）"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M102": {
    "id": "TANG_V2_M102",
    "name": "簪花04",
    "category": "发饰",
    "groupLabel": "发饰",
    "period": "中唐",
    "summary": "造型取自《簪花仕女图》全卷从左至右第6位较大仕女的头顶花饰。以图像形态为参考进行数字复原；花种及画作断代不作定论。",
    "intro": [
      {
        "heading": "花饰入髻",
        "text": "簪花指在发髻上插戴花朵，既可用鲜花，也可采用仿生花饰。唐诗中有山花插髻的描写，簪花亦见于宴游等生活场景。"
      },
      {
        "heading": "仕女画中的簪花",
        "text": "传周昉《簪花仕女图》中的多位仕女在高髻顶部装饰不同花朵，花饰的轮廓与深色发髻相衬，与珠玉、钗饰共同构成盛装形象。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "孟可《盛世华妆——唐代女性妆饰文化研究》（2018），第27-28页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/flower-detail-4.png",
        "title": "《簪花仕女图》局部（传周昉绘）",
        "name": "《簪花仕女图》局部（传周昉绘）"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M094": {
    "id": "TANG_V2_M094",
    "name": "玉背角篦·正插",
    "category": "发饰",
    "groupLabel": "发饰",
    "period": "晚唐",
    "summary": "参考水邱氏墓玉背角篦的数字设计；正插佩戴。",
    "intro": [
      {
        "heading": "玉背角篦",
        "text": "晚唐水邱氏墓出土玉背角篦，玉制梳背与角质篦齿组合，出土位置在墓主人头部。复合式梳篦通过榫卯等结构连接不同材质，兼顾梳篦的形制与装饰。"
      },
      {
        "heading": "插梳风尚",
        "text": "唐代女子亦将梳篦插于髻间，露出精美的梳背。梳背可以用玉石、金银等材料制作，形成醒目的发间装饰。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "张卫红《唐代女性妆具的考古学研究——以墓葬出土实物为中心》（2015），第17-20,25页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/jade-comb-object.png",
        "title": "水邱氏墓玉背角篦",
        "name": "水邱氏墓玉背角篦"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M105": {
    "id": "TANG_V2_M105",
    "name": "玉背角篦·倒插",
    "category": "发饰",
    "groupLabel": "发饰",
    "period": "晚唐",
    "summary": "同一玉背角篦素材倒插；佩戴参数独立。",
    "intro": [
      {
        "heading": "玉背角篦",
        "text": "晚唐水邱氏墓出土玉背角篦，玉制梳背与角质篦齿组合，出土位置在墓主人头部。复合式梳篦通过榫卯等结构连接不同材质，兼顾梳篦的形制与装饰。"
      },
      {
        "heading": "插梳风尚",
        "text": "唐代女子亦将梳篦插于髻间，露出精美的梳背。梳背可以用玉石、金银等材料制作，形成醒目的发间装饰。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "张卫红《唐代女性妆具的考古学研究——以墓葬出土实物为中心》（2015），第17-20,25页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/checked/jade-comb-object.png",
        "title": "水邱氏墓玉背角篦",
        "name": "水邱氏墓玉背角篦"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M089": {
    "id": "TANG_V2_M089",
    "name": "梳背01",
    "category": "发饰",
    "groupLabel": "发饰",
    "period": "盛唐",
    "summary": "参考唐代同类器物形制的数字设计；具体实物对应待核。",
    "intro": [
      {
        "heading": "",
        "text": "唐代插梳风尚使梳篦由日常理发用品兼具首饰功能。金银梳背常饰花叶、禽鸟、蔓草等纹样，部分精致薄小的器物更适于佩戴装饰。插戴时梳齿隐入发中，带纹饰的梳背露于髻外。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "张卫红《唐代女性妆具的考古学研究——以墓葬出土实物为中心》（2015），第17-20,25页"
    },
    "images": [
      {
        "src": "assets/tang/evidence/妆具/tang_ref_daolian_detail_01.png",
        "title": "《捣练图》仕女插梳形象",
        "name": "《捣练图》仕女插梳形象"
      }
    ],
    "imageNote": "",
    "sources": []
  },
  "TANG_V2_M104": {
    "id": "TANG_V2_M104",
    "name": "梳背02",
    "category": "发饰",
    "groupLabel": "发饰",
    "period": "盛唐",
    "summary": "参考唐代同类器物形制的数字设计；具体实物对应待核。",
    "intro": [
      {
        "heading": "",
        "text": "唐代插梳风尚使梳篦由日常理发用品兼具首饰功能。金银梳背常饰花叶、禽鸟、蔓草等纹样，部分精致薄小的器物更适于佩戴装饰。插戴时梳齿隐入发中，带纹饰的梳背露于髻外。"
      }
    ],
    "culture": null,
    "historyChapter": "",
    "history": {
      "literature": "张卫红《唐代女性妆具的考古学研究——以墓葬出土实物为中心》（2015），第17-20,25页"
    },
    "images": [],
    "imageNote": "",
    "sources": []
  }
};

const toolKnowledge = {
  "TANG_T001": {
    "title": "铜镜",
    "category": "照容器具",
    "intro": "铜镜正面经磨制用于照容，背面常以镜钮为中心布置纹饰。唐镜兼有圆形、花瓣式等形制，镜背装饰与实际照容的功能相互独立。\n铜镜可以置于妆奁中收纳，也可在梳妆时取出照容。小型掌中镜便于随身携带，反映整饰仪容并不局限于室内固定的梳妆空间。\n唐代铜镜既是生活用品，也体现器物制作与装饰工艺。观察镜背纹饰、镜钮和整体器形，可以了解实用器物如何兼具审美价值。",
    "artifactName": "（具体文物与图片见「展开档案」）",
    "institution": "中国国家博物馆（具体藏品见档案）",
    "archiveId": "A_TANG_MIRROR",
    "archiveTitle": "唐代铜镜：方寸之间，映见万象",
    "images": [
      {
        "src": "assets/tang/evidence/checked/tang_mirror_01.webp",
        "title": "唐代铜镜",
        "name": "唐代铜镜"
      }
    ],
    "chapters": [
      {
        "title": "器物形制",
        "content": "铜镜正面经磨制用于照容，背面常以镜钮为中心布置纹饰。唐镜兼有圆形、花瓣式等形制，镜背装饰与实际照容的功能相互独立。",
        "images": [],
        "sources": []
      },
      {
        "title": "日常使用",
        "content": "铜镜可以置于妆奁中收纳，也可在梳妆时取出照容。小型掌中镜便于随身携带，反映整饰仪容并不局限于室内固定的梳妆空间。",
        "images": [],
        "sources": []
      },
      {
        "title": "文化与工艺",
        "content": "唐代铜镜既是生活用品，也体现器物制作与装饰工艺。观察镜背纹饰、镜钮和整体器形，可以了解实用器物如何兼具审美价值。",
        "images": [],
        "sources": []
      }
    ],
    "sources": []
  },
  "TANG_T002": {
    "title": "眉黛（画眉用品）",
    "category": "眉妆用品",
    "intro": "黛是古代画眉材料的常见称谓。唐代眉色有浓淡变化，石黛可以呈近黑或偏绿的色泽；文献中也出现以乌墨描眉的记载。\n描眉通过控制眉身宽度、弧度和两端形态塑造面容。细长柳眉、弯曲月眉、短阔桂叶眉及八字低眉等体现唐代眉妆的多样性。\n初唐细眉与阔眉并存，武周前后宽眉的形态更加丰富，盛唐及中晚唐仍有长眉与短阔眉同时出现。眉妆也常与额饰、白粉和胭脂共同搭配。",
    "artifactName": "永泰公主阴线仕女画拓片；《簪花仕女图》局部",
    "institution": "中国国家博物馆；辽宁省博物馆（画作收藏）",
    "archiveId": "A_TANG_BROWS",
    "archiveTitle": "唐代画眉：眉间风尚",
    "images": [],
    "chapters": [
      {
        "title": "画眉材料",
        "content": "黛是古代画眉材料的常见称谓。唐代眉色有浓淡变化，石黛可以呈近黑或偏绿的色泽；文献中也出现以乌墨描眉的记载。",
        "images": [],
        "sources": []
      },
      {
        "title": "画眉方式",
        "content": "描眉通过控制眉身宽度、弧度和两端形态塑造面容。细长柳眉、弯曲月眉、短阔桂叶眉及八字低眉等体现唐代眉妆的多样性。",
        "images": [],
        "sources": []
      },
      {
        "title": "妆饰风尚",
        "content": "初唐细眉与阔眉并存，武周前后宽眉的形态更加丰富，盛唐及中晚唐仍有长眉与短阔眉同时出现。眉妆也常与额饰、白粉和胭脂共同搭配。",
        "images": [],
        "sources": []
      }
    ],
    "sources": []
  },
  "TANG_T003": {
    "title": "粉盒（妆粉）",
    "category": "底妆用品",
    "intro": "脂粉盒用于收纳妆料，便于日常保存和取用。唐墓中发现瓷质、玉石质与金银质小盒，器形包括圆盒、带足盒等。\n白粉可使肤色显得明亮，也可和胭脂调和或分层敷施，形成白妆、桃花妆和飞霞妆等视觉效果。古代铅粉含有有害成分，不宜在现代照搬其配方。\n陕西凤翔隋唐墓出土瓷盒可见以黑彩绘制的花卉纹饰。脂粉容器的具体内容物不能只凭外形判断，需结合出土残留物与考古情境。",
    "artifactName": "唐代化妆用瓷盒、唐代女子图像（见档案）",
    "institution": "来源见对应展开档案；文物实例须逐件核实",
    "archiveId": "A_TANG_POWDER",
    "archiveTitle": "唐代粉妆：粉白之间",
    "images": [
      {
        "src": "assets/tang/evidence/checked/w_powder_box.png",
        "title": "陕西凤翔隋唐墓出土瓷盒（考古线图）",
        "name": "陕西凤翔隋唐墓出土瓷盒（考古线图）"
      }
    ],
    "chapters": [
      {
        "title": "器物与用途",
        "content": "脂粉盒用于收纳妆料，便于日常保存和取用。唐墓中发现瓷质、玉石质与金银质小盒，器形包括圆盒、带足盒等。",
        "images": [],
        "sources": []
      },
      {
        "title": "粉妆方式",
        "content": "白粉可使肤色显得明亮，也可和胭脂调和或分层敷施，形成白妆、桃花妆和飞霞妆等视觉效果。古代铅粉含有有害成分，不宜在现代照搬其配方。",
        "images": [],
        "sources": []
      },
      {
        "title": "考古实物",
        "content": "陕西凤翔隋唐墓出土瓷盒可见以黑彩绘制的花卉纹饰。脂粉容器的具体内容物不能只凭外形判断，需结合出土残留物与考古情境。",
        "images": [],
        "sources": []
      }
    ],
    "sources": []
  },
  "TANG_T004": {
    "title": "胭脂盒",
    "category": "面颊妆用品",
    "intro": "胭脂用于在双颊、眼周、额际或下颌等处形成红色妆效。它可以与白粉配合，依施妆部位、浓淡及晕染范围产生不同的红妆。\n唐代脂粉盒材质包括陶瓷、石质及金银等，盖与盒身相合以保存妆料。不同容器的功能并不能仅凭纹饰与形状区分。\n高秀峰夫妇墓出土三足鎏金银盒，盒内发现胭脂残留，为辨识此类容器的实际用途提供了重要依据。",
    "artifactName": "唐代女俑及仿唐妆教学图像（见档案）",
    "institution": "来源见对应展开档案；文物实例须逐件核实",
    "archiveId": "A_TANG_ROUGE",
    "archiveTitle": "唐代胭脂：颊上红云",
    "images": [
      {
        "src": "assets/tang/evidence/checked/w_rouge_box.png",
        "title": "高秀峰夫妇墓三足鎏金银盒（考古线图）",
        "name": "高秀峰夫妇墓三足鎏金银盒（考古线图）"
      }
    ],
    "chapters": [
      {
        "title": "妆料与用途",
        "content": "胭脂用于在双颊、眼周、额际或下颌等处形成红色妆效。它可以与白粉配合，依施妆部位、浓淡及晕染范围产生不同的红妆。",
        "images": [],
        "sources": []
      },
      {
        "title": "器物形制",
        "content": "唐代脂粉盒材质包括陶瓷、石质及金银等，盖与盒身相合以保存妆料。不同容器的功能并不能仅凭纹饰与形状区分。",
        "images": [],
        "sources": []
      },
      {
        "title": "考古实物",
        "content": "高秀峰夫妇墓出土三足鎏金银盒，盒内发现胭脂残留，为辨识此类容器的实际用途提供了重要依据。",
        "images": [],
        "sources": []
      }
    ],
    "sources": []
  },
  "TANG_T005": {
    "title": "唇脂盒（口脂容器）",
    "category": "唇妆用品",
    "intro": "口脂和唇脂与润唇、修饰唇色有关。脂膏中可加入色料形成有色唇脂，孙思邈《备急千金要方》保留了有关唇部护理的方剂记载。\n唐代小口妆不一定沿真实唇缘涂满，可在嘴唇中央点染圆点、花瓣或其他轮廓。脂膏的质地与颜色也影响妆效。\n河南偃师杏园唐墓出土鎏金银盒，是盛放口脂等化妆品的器物例证，显示妆料储存与金属器物制作工艺的联系。",
    "artifactName": "唐俑面部图像、口脂历史文献（见档案）",
    "institution": "来源见对应展开档案；文物实例须逐件核实",
    "archiveId": "A_TANG_LIP",
    "archiveTitle": "唐代唇脂：朱唇与润泽",
    "images": [
      {
        "src": "assets/tang/evidence/checked/zhu_242.png",
        "title": "偃师杏园唐墓出土鎏金银盒",
        "name": "偃师杏园唐墓出土鎏金银盒"
      }
    ],
    "chapters": [
      {
        "title": "口脂与唇脂",
        "content": "口脂和唇脂与润唇、修饰唇色有关。脂膏中可加入色料形成有色唇脂，孙思邈《备急千金要方》保留了有关唇部护理的方剂记载。",
        "images": [],
        "sources": []
      },
      {
        "title": "点唇方式",
        "content": "唐代小口妆不一定沿真实唇缘涂满，可在嘴唇中央点染圆点、花瓣或其他轮廓。脂膏的质地与颜色也影响妆效。",
        "images": [],
        "sources": []
      },
      {
        "title": "考古实物",
        "content": "河南偃师杏园唐墓出土鎏金银盒，是盛放口脂等化妆品的器物例证，显示妆料储存与金属器物制作工艺的联系。",
        "images": [],
        "sources": []
      }
    ],
    "sources": []
  },
  "TANG_T006": {
    "title": "面饰匣（花钿与面靥）",
    "category": "面饰收纳器具（设计入口）",
    "intro": "花钿、面靥与斜红各有主要施饰部位。花钿多见于眉间及额部，面靥通常点于脸颊，斜红则描绘在眼角外侧近鬓处。\n花钿可直接点画，也可将薄片剪裁成纹样后贴于额间。面靥常以胭脂点染，也有装饰性纹样；斜红则主要以红色妆料描绘于面侧近鬓处。初唐图像中可见圆点、水滴、扇面等形态，后来花卉与动物图样更加丰富。\n此处面饰匣用于集中呈现不同面饰选择。面饰材料和收纳器的具体对应关系尚不能由现存图像确定，不将该匣认定为某一件古代出土器物。",
    "artifactName": "唐代人物陶俑、敦煌壁画相关面饰证据（注意区分时代）",
    "institution": "来源见对应展开档案；文物实例须逐件核实",
    "archiveId": "A_TANG_FACE",
    "archiveTitle": "唐代面饰：花钿、面靥与斜红",
    "images": [],
    "chapters": [
      {
        "title": "面饰的种类",
        "content": "花钿、面靥与斜红各有主要施饰部位。花钿多见于眉间及额部，面靥通常点于脸颊，斜红则描绘在眼角外侧近鬓处。",
        "images": [],
        "sources": []
      },
      {
        "title": "妆饰方式",
        "content": "花钿可直接点画，也可将薄片剪裁成纹样后贴于额间。面靥常以胭脂点染，也有装饰性纹样；斜红则主要以红色妆料描绘于面侧近鬓处。初唐图像中可见圆点、水滴、扇面等形态，后来花卉与动物图样更加丰富。",
        "images": [],
        "sources": []
      },
      {
        "title": "使用与收纳",
        "content": "此处面饰匣用于集中呈现不同面饰选择。面饰材料和收纳器的具体对应关系尚不能由现存图像确定，不将该匣认定为某一件古代出土器物。",
        "images": [],
        "sources": []
      }
    ],
    "sources": []
  },
  "TANG_T007": {
    "title": "额黄妆料（黄粉盒）",
    "category": "额部妆饰用品",
    "intro": "额黄是在额部施黄色妆料的方式，常与白粉、黛眉等形成色彩对照。唐代也有两颊施黄的表现，但与本网站展示的额部涂黄有所区别。\n卢照邻《长安古意》以鸦黄粉白描写女子的妆饰，提供了观察黄妆风尚的文学线索。黄粉配方与原料不能仅从诗文确定。\n小盒可以收纳不同色彩的妆料。现有材料尚不足以确认某件出土盒专门用于额黄，因此这里以黄粉盒作为互动入口。",
    "artifactName": "真实器物图/妆容图像见展开档案",
    "institution": "见对应史料链接",
    "archiveId": "A_TANG_FOREHEAD",
    "archiveTitle": "唐代额黄妆料（黄粉盒）：文化档案",
    "images": [],
    "chapters": [
      {
        "title": "额黄妆饰",
        "content": "额黄是在额部施黄色妆料的方式，常与白粉、黛眉等形成色彩对照。唐代也有两颊施黄的表现，但与本网站展示的额部涂黄有所区别。",
        "images": [],
        "sources": []
      },
      {
        "title": "历史风尚",
        "content": "卢照邻《长安古意》以鸦黄粉白描写女子的妆饰，提供了观察黄妆风尚的文学线索。黄粉配方与原料不能仅从诗文确定。",
        "images": [],
        "sources": []
      },
      {
        "title": "妆料收纳",
        "content": "小盒可以收纳不同色彩的妆料。现有材料尚不足以确认某件出土盒专门用于额黄，因此这里以黄粉盒作为互动入口。",
        "images": [],
        "sources": []
      }
    ],
    "sources": []
  },
  "TANG_T008": {
    "title": "梳篦与发髻用品",
    "category": "梳发用品",
    "intro": "梳与篦统称栉，梳齿较疏，篦齿细密。唐代出土梳篦包括木、骨及金属制品，也有梳背与梳齿分别制作的复合式器物。\n梳篦用于梳理头发，篦还能清理发垢；插梳时梳齿没入发束，露出带纹饰的梳背。唐诗中有关插梳的描写反映这类器物兼具装饰功能。\n扬州三元路窖藏出土银鎏金篦，篦背以联珠纹分区，并饰蔓草与伎乐飞天等纹样，体现了金属梳篦的装饰工艺。",
    "artifactName": "真实器物图/妆容图像见展开档案",
    "institution": "见对应史料链接",
    "archiveId": "A_TANG_HAIR",
    "archiveTitle": "唐代梳篦与发髻用品：文化档案",
    "images": [
      {
        "src": "assets/tang/evidence/checked/w_comb.png",
        "title": "扬州三元路窖藏银鎏金篦",
        "name": "扬州三元路窖藏银鎏金篦"
      }
    ],
    "chapters": [
      {
        "title": "器物形制",
        "content": "梳与篦统称栉，梳齿较疏，篦齿细密。唐代出土梳篦包括木、骨及金属制品，也有梳背与梳齿分别制作的复合式器物。",
        "images": [],
        "sources": []
      },
      {
        "title": "梳理与插戴",
        "content": "梳篦用于梳理头发，篦还能清理发垢；插梳时梳齿没入发束，露出带纹饰的梳背。唐诗中有关插梳的描写反映这类器物兼具装饰功能。",
        "images": [],
        "sources": []
      },
      {
        "title": "考古工艺",
        "content": "扬州三元路窖藏出土银鎏金篦，篦背以联珠纹分区，并饰蔓草与伎乐飞天等纹样，体现了金属梳篦的装饰工艺。",
        "images": [],
        "sources": []
      }
    ],
    "sources": []
  },
  "TANG_T009": {
    "title": "发饰匣（簪钗饰物）",
    "category": "发饰收纳用品",
    "intro": "簪钗、步摇、花饰和插梳是唐代发髻的重要装饰。簪通常单股，钗多双股；步摇带有悬垂饰件，能随行走产生摇动。\n金银、玉石、骨等都可用作发饰材料。簪首和钗首亦可作花鸟等纹样。\n中晚唐出土花簪、花钗和装饰性梳篦更加丰富。此处发饰匣是集中选择头饰的入口，不代表一件已经确认的古代专用收纳盒。",
    "artifactName": "真实器物图/妆容图像见展开档案",
    "institution": "见对应史料链接",
    "archiveId": "A_TANG_HAIRPIN",
    "archiveTitle": "唐代发饰匣（簪钗饰物）：文化档案",
    "images": [],
    "chapters": [
      {
        "title": "发饰种类",
        "content": "簪钗、步摇、花饰和插梳是唐代发髻的重要装饰。簪通常单股，钗多双股；步摇带有悬垂饰件，能随行走产生摇动。",
        "images": [],
        "sources": []
      },
      {
        "title": "制作与佩戴",
        "content": "金银、玉石、骨等都可用作发饰材料。簪首和钗首亦可作花鸟等纹样。",
        "images": [],
        "sources": []
      },
      {
        "title": "梳妆风尚",
        "content": "中晚唐出土花簪、花钗和装饰性梳篦更加丰富。此处发饰匣是集中选择头饰的入口，不代表一件已经确认的古代专用收纳盒。",
        "images": [],
        "sources": []
      }
    ],
    "sources": []
  },
  "TANG_T010": {
    "title": "妆奁（综合收纳）",
    "category": "综合梳妆容器",
    "intro": "妆奁集中收纳铜镜、梳篦、脂粉盒等器物，便于陈设、携带和取用。唐墓中的妆奁遗存多见漆木器，有些仍保留内部妆具。\n妆奁可有不同的形状与收纳结构，漆木器因年代久远常有腐朽，金属合页、装饰片等有时能为了解原有结构提供线索。偃师杏园李景由墓的银箔平脱方漆盒分为上下两层，上层收纳梳子与饰物，下层放置漆粉盒、鎏金银盒、小银碗及小型鎏金铜镜。其结构说明妆奁内部可以按器物种类分层收纳。\n吴忠西郊唐墓M106出土漆盒，偃师杏园唐墓也发现漆盒类器物。墓葬中妆奁与其他梳妆用品的组合，有助于认识唐代女性的日常梳妆活动。",
    "artifactName": "真实器物图/妆容图像见展开档案",
    "institution": "见对应史料链接",
    "archiveId": "A_TANG_CASE",
    "archiveTitle": "唐代妆奁（综合收纳）：文化档案",
    "images": [
      {
        "src": "assets/tang/evidence/checked/w_case.png",
        "title": "吴忠西郊唐墓M106漆盒",
        "name": "吴忠西郊唐墓M106漆盒"
      }
    ],
    "chapters": [
      {
        "title": "器物用途",
        "content": "妆奁集中收纳铜镜、梳篦、脂粉盒等器物，便于陈设、携带和取用。唐墓中的妆奁遗存多见漆木器，有些仍保留内部妆具。",
        "images": [],
        "sources": []
      },
      {
        "title": "结构与材料",
        "content": "妆奁可有不同的形状与收纳结构，漆木器因年代久远常有腐朽，金属合页、装饰片等有时能为了解原有结构提供线索。偃师杏园李景由墓的银箔平脱方漆盒分为上下两层，上层收纳梳子与饰物，下层放置漆粉盒、鎏金银盒、小银碗及小型鎏金铜镜。其结构说明妆奁内部可以按器物种类分层收纳。",
        "images": [],
        "sources": []
      },
      {
        "title": "考古实物",
        "content": "吴忠西郊唐墓M106出土漆盒，偃师杏园唐墓也发现漆盒类器物。墓葬中妆奁与其他梳妆用品的组合，有助于认识唐代女性的日常梳妆活动。",
        "images": [],
        "sources": []
      }
    ],
    "sources": []
  }
};
const PERIOD_TITLE_CATEGORY = "眉妆";

return {makeupKnowledge,toolKnowledge,PERIOD_TITLE_CATEGORY};
},
"src/components/drawerParts.js":function(require){
const { el, closeIcon } = require("src/utils/dom.js");

/** 抽屉顶部：小标题 / 返回 / 关闭 */
function drawerHead({ kicker, onBack, backLabel, onClose, closeLabel = '关闭' }) {
  const left = el('div', { class: 'drawer__head-left' }, [
    onBack
      ? el(
          'button',
          { class: 'back-link', type: 'button', 'aria-label': `返回${backLabel || '上一页'}`, onclick: onBack },
          [el('span', { class: 'arrow', text: '←' }), el('span', { text: backLabel || '返回' })]
        )
      : el('p', { class: 'drawer__kicker', text: kicker }),
  ]);

  const right = el('button', {
    class: 'icon-btn',
    type: 'button',
    'aria-label': closeLabel,
    onclick: onClose,
  });
  right.append(closeIcon());

  return el('header', { class: 'drawer__head' }, [left, right]);
}

/** 正文按换行分段，保留数据库原文的句子顺序 */
function paragraphs(text) {
  return String(text || '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => el('p', { class: 'doc-para', text: line }));
}

/**
 * 史料图片：保持原始宽高比完整显示，不裁切、不拉伸。
 * 图注保留数据库中的图片名称、文献、页码与来源。
 */
function evidenceFigure({ src, alt, title, meta = [], note, file, tag, url, linkLabel = '来源 ↗' }) {
  const frame = el('div', { class: 'evidence__frame' });
  if (src) {
    frame.append(
      el('img', {
        class: 'evidence__img',
        src,
        alt: alt || title || '史料图片',
        loading: 'lazy',
        decoding: 'async',
        draggable: 'false',
      })
    );
  } else {
    frame.append(el('span', { class: 'evidence__missing', text: '暂无图像' }));
  }

  const cap = el('figcaption', { class: 'evidence__cap' }, [
    title ? el('p', { class: 'evidence__title', text: title }) : null,
    ...meta.filter(Boolean).map((line) => el('p', { class: 'evidence__meta', text: line })),
    note ? el('p', { class: 'evidence__note', text: note }) : null,
    el('p', { class: 'evidence__foot' }, [
      tag ? el('span', { class: 'evidence__tag', text: tag }) : null,
      file ? el('span', { class: 'evidence__file', text: file }) : null,
      url
        ? el('a', {
            class: 'evidence__link',
            href: url,
            target: '_blank',
            rel: 'noreferrer',
            text: linkLabel,
          })
        : null,
    ]),
  ]);

  return el('figure', { class: 'evidence' }, [frame, cap]);
}

/** 妆具档案章节：正文 + 本章图片 + 本章参考链接 */
function toolChapters(chapters = []) {
  if (!chapters.length) return null;
  return el(
    'div',
    { class: 'archive-chapters' },
    chapters.map((chapter) => {
      const head = el('div', { class: 'doc-block__head' }, [
        el('h4', { class: 'doc-block__title', text: chapter.title || '' }),
      ]);
      const body = el('div', { class: 'doc-block__body' }, paragraphs(chapter.content));
      const figures = (chapter.images || []).map((image) =>
        evidenceFigure({
          src: image.src,
          alt: image.name,
          title: image.name || image.artifactName || '',
          meta: [image.dynasty, image.institution].filter(Boolean),
          note: image.note,
          file: image.file,
          tag: image.license,
          url: image.url,
        })
      );
      // 图片脚注已列出逐张来源链接时不重复列出本章同一链接
      const figureUrls = new Set((chapter.images || []).map((image) => image.url).filter(Boolean));
      const linkedSources = (chapter.sources || []).filter((s) => !s.url || !figureUrls.has(s.url));
      const sources = linkedSources.length
        ? el(
            'ul',
            { class: 'doc-sources' },
            linkedSources.map((s) =>
              el('li', {}, [
                s.url
                  ? el('a', { href: s.url, target: '_blank', rel: 'noreferrer', text: s.label || s.url })
                  : el('span', { text: s.label || '' }),
              ])
            )
          )
        : null;
      return el('section', { class: 'doc-block' }, [head, body, ...figures, sources]);
    })
  );
}

return {drawerHead,paragraphs,evidenceFigure,toolChapters};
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
},
"src/components/makeupSelector.js":function(require){
const {
  makeupByCategory,
  makeupGroups,
  thumbTransform,
} = require("src/data/tangMakeups.js");
const { drawerHead } = require("src/components/drawerParts.js");
const { el } = require("src/utils/dom.js");

function thumb(option, box) {
  const t = thumbTransform(option.assetPath, box);
  const wrap = el('span', {
    class: 'opt__thumb',
    style: { width: `${box.w}px`, height: `${box.h}px` },
  });
  if (!t) {
    wrap.append(el('span', { style: { display: 'block', width: '100%', height: '100%' } }));
    return wrap;
  }
  const img = el('img', {
    src: option.assetPath,
    alt: '',
    draggable: 'false',
    loading: 'eager',
    decoding: 'async',
  });
  img.style.width = `${t.meta.w}px`;
  img.style.height = `${t.meta.h}px`;
  img.style.transform = `translate(${t.tx.toFixed(2)}px, ${t.ty.toFixed(2)}px) scale(${t.k.toFixed(4)})`;
  wrap.append(img);
  return wrap;
}

const GROUP_INTRO = {
  blush: '胭脂可与白粉配合，点染眼睑、双颊等部位。唐代红妆因色泽浓淡及着色范围而各有变化。',
  lip: '唐代点唇常先以白粉遮盖原唇色，再用唇脂点画；唇形可小于原唇缘。盛唐尤重娇小的朱唇。',
  eyebrow: '眉黛可描出不同长短、粗细与弧度的眉式，唐代细眉、阔眉及多种收梢方式随时代变化。',
  eye: '古代眼妆常强调上眼睑的凤梢，也可于眼周点染红紫色妆料。',
  huadian: '花钿是眉间、前额的装饰，可点画或剪贴，纹样有几何形、花卉及禽鸟等。',
  mianye: '面靥源于对笑靥的装饰，常点于口角附近的双颊。',
  xiehong: '斜红以红色装点眼角外侧、近鬓处，弦月、卷云等纹样见于不同图像。',
  foreheadYellow: '额黄以黄色妆料装饰前额。',
  hair: '唐代髻式有反绾、盘叠、结鬟、结椎等多种结构，造型随时代与场合变化。',
  flower: '簪花是在发髻上插戴鲜花或仿生花饰，花朵与深色发髻相衬。',
  comb: '梳篦既可理发，也可插戴于髻间，露出富有纹饰的梳背。',
  buyao: '步摇以可随步履摇动的活动饰件为特色。',
  hairpin: '簪钗兼有固发和装饰作用，簪多为单股，钗多为双股。',
};

const HAIR_ACCESSORY_GROUPS = ['flower', 'comb', 'buyao', 'hairpin'];

/** 第二层：打开妆具，选择妆容 */
function renderMakeupSelector({ tool, makeup, activeGroup, isSelected, actions, knowledgeOpen }) {
  const groupKey = activeGroup || (tool.groups || [])[0];
  const group = makeupGroups[groupKey];
  const options = makeupByCategory[groupKey] || [];
  const current = options.find((option) => isSelected(groupKey, option));

  const head = drawerHead({
    kicker: tool.name,
    onClose: actions.close,
  });

  const tabs =
    (tool.groups || []).length > 1
      ? el(
          'div',
          { class: 'subgroup-tabs', role: 'tablist' },
          tool.groups.map((key) => {
            const g = makeupGroups[key];
            const selectedCount = (makeupByCategory[key] || []).filter((o) => isSelected(key, o)).length;
            return el(
              'button',
              {
                class: `subgroup-tab${key === groupKey ? ' is-on' : ''}`,
                type: 'button',
                role: 'tab',
                'aria-selected': key === groupKey ? 'true' : 'false',
                onclick: () => actions.setActiveGroup(key),
              },
              [
                el('span', { text: g.tab }),
                selectedCount ? el('span', { class: 'subgroup-tab__count', text: '·' }) : null,
              ]
            );
          })
        )
      : null;

  const rows = options.map((option) => {
    const on = Boolean(isSelected(groupKey, option));
    // 双列图谱式排版空间有限：去掉「簪钗·」这样的分组前缀，由分类标签承担
    const label = option.name;
    return el(
      'button',
      {
        class: `opt${on ? ' is-on' : ''}`,
        type: 'button',
        role: 'option',
        'aria-selected': on ? 'true' : 'false',
        'data-makeup': option.id,
        title: option.name,
        onclick: () => actions.selectMakeup(option.id),
      },
      [
        thumb(option, group.thumb),
        el('span', { class: 'opt__name', text: label }),
        el('span', { class: 'opt__mark' }),
      ]
    );
  });

  const list = el(
    'div',
    {
      class: `opt-list${group.layout === 'grid' ? ' opt-list--grid' : ''}`,
      role: 'listbox',
      'aria-label': `${group.heading}选项`,
    },
    rows
  );

  const needsHairHint = HAIR_ACCESSORY_GROUPS.includes(groupKey) && !makeup.hair;

  const currentBlock = el(
    'div',
    { class: `selector__current${current ? '' : ' is-empty'}` },
    [
      current
        ? el('span', { class: 'selector__current-name', text: current.name })
        : el('span', { class: 'selector__current-name', text: '尚未选择' }),
      current
        ? el('span', {
            class: 'selector__current-hint',
            text: knowledgeOpen ? '介绍与史料已展开' : '介绍与史料已收起',
          })
        : el('span', { class: 'selector__current-hint', text: '择一妆容即见图文' }),
    ]
  );

  const notes = [];
  if (needsHairHint) {
    notes.push(
      el('p', {
        class: 'selector__note',
        text: '尚未绾髻：请先在「梳篦」中择一款发髻，已选发饰将在绾髻后显示。',
      })
    );
  }
  if (group.mode === 'toggle') {
    notes.push(
      el('p', {
        class: 'selector__note',
        text: '此类面饰可与花钿、面靥同时施用，再点一次即可取消。',
      })
    );
  } else if (groupKey !== 'base') {
    notes.push(
      el('p', {
        class: 'selector__note',
        text: '再点一次已选妆容即可取消，介绍与史料会随之收起。',
      })
    );
  }
  if (current?.assetNote) {
    notes.push(el('p', { class: 'selector__note', text: current.assetNote }));
  }

  const body = el('div', { class: 'drawer__body' }, [
    el('div', { class: 'drawer__scroll' }, [
      el('div', { class: 'selector__head' }, [
        el('h2', { class: 'title-md', style: { marginTop: '8px' }, text: group.heading }),
      ]),
      tabs,
      GROUP_INTRO[groupKey] ? el('p', { class: 'selector__common', text: GROUP_INTRO[groupKey] }) : null,
      list,
      ...(needsHairHint ? [notes[0]] : []),
    ]),
  ]);

  return el('div', { style: { display: 'contents' } }, [head, body]);
}

return {renderMakeupSelector};
},
"src/components/knowledgeDrawer.js":function(require){
const { makeupKnowledge, PERIOD_TITLE_CATEGORY } = require("src/data/tangKnowledge.js");
const { drawerHead, evidenceFigure, paragraphs } = require("src/components/drawerParts.js");
const { el, clear } = require("src/utils/dom.js");

/**
 * 左侧知识抽屉：所选妆容的介绍与史料。
 * 与右侧妆容选择抽屉同时存在，切换妆容时只更新内容，不反复收起。
 */
function createKnowledgeDrawer({ onClose }) {
  const panel = el('aside', {
    class: 'knowledge',
    'aria-label': '妆容介绍与史料',
    'aria-hidden': 'true',
  });

  let lastId = '';

  function renderContent(makeupId) {
    const entry = makeupKnowledge[makeupId];
    clear(panel);
    if (!entry) return;

    const period = entry.category === PERIOD_TITLE_CATEGORY ? entry.period : '';
    const head = drawerHead({ onClose, closeLabel: '收起介绍与史料' });
    const figures = entry.images.map(image => evidenceFigure({src:image.src, title:image.title || image.name}));
    const scroll = el('div', { class: 'knowledge__scroll' }, [
      el('h2', { class: 'title-lg knowledge__title' }, [el('span',{text:entry.name}),period ? el('span',{class:'knowledge__period',text:period}):null]),
      el('div',{class:'rule'}),
      el('div',{class:'knowledge__body'},entry.intro.map(section=>el("section",{class:"knowledge-section"},[section.heading?el("h3",{class:"knowledge-section__title",text:section.heading}):null,...paragraphs(section.text)]))),
      ...figures,
    ]);
    panel.append(head, scroll);
    const scroller = panel.querySelector('.knowledge__scroll');
    if (scroller) scroller.scrollTop = 0;
  }

  function update(state) {
    const { knowledge } = state;
    const isOpen = Boolean(knowledge.isOpen && knowledge.makeupId);
    panel.classList.toggle('is-open', isOpen);
    panel.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
    if (!isOpen) {
      lastId = '';
      return;
    }
    if (knowledge.makeupId === lastId) return;
    lastId = knowledge.makeupId;
    renderContent(knowledge.makeupId);
  }

  return { el: panel, update };
}

return {createKnowledgeDrawer};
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
"src/components/toolHotspots.js":function(require){
const { MIRROR, SCENE } = require("src/data/tangSceneLayout.js");
const { tangTools } = require("src/data/tangTools.js");
const { el, svgEl } = require("src/utils/dom.js");

/**
 * 透明妆具热区：直接覆盖在背景实物上的 SVG 形状。
 * 悬停时由 toolPreview 在妆具附近浮现介绍，点击仍打开器物档案。
 */
function createToolHotspots({ onSelect, onHover, onHoverEnd, getFrame }) {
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

return {createToolHotspots};
},
"src/components/toolPreview.js":function(require){
const { MIRROR } = require("src/data/tangSceneLayout.js");
const { toolKnowledge } = require("src/data/tangKnowledge.js");
const { toolById, tangTools } = require("src/data/tangTools.js");
const { clear, el } = require("src/utils/dom.js");
const clamp=(v,a,b)=>Math.max(a,Math.min(v,Math.max(a,b)));
const overlap=(a,b)=>Math.max(0,Math.min(a.left+a.width,b.left+b.width)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.top+a.height,b.top+b.height)-Math.max(a.top,b.top));
function createToolPreview({getFrame}){
 const panel=el('div',{class:'tool-preview',role:'tooltip','aria-hidden':'true'});
 let timer=null, active=null, last=null, pending=null, switchTimer=null, inside=false;
 function stop(){clearTimeout(timer);timer=null;}
 function cancelSwitch(){clearTimeout(switchTimer);switchTimer=null;pending=null;}
 function queueSwitch(){clearTimeout(switchTimer);if(!pending||inside)return;switchTimer=setTimeout(()=>{if(!pending||inside)return;const next=pending;cancelSwitch();open(next.id,next.rect);},220);}
 let previous=null, towardUntil=0;
 function distance(e,p){return Math.hypot(Math.max(p.left-e.clientX,0,e.clientX-p.right),Math.max(p.top-e.clientY,0,e.clientY-p.bottom));}
 function track(e){const p=panel.getBoundingClientRect();if(active&&!inside&&previous){const before=distance(previous,p),now=distance(e,p);if(now<before-0.5&&now<180){towardUntil=performance.now()+180;if(pending)queueSwitch();else if(timer){stop();timer=setTimeout(hide,240);}}}previous={clientX:e.clientX,clientY:e.clientY};}
 document.addEventListener('pointermove',track,{passive:true});
 function hide(){stop();cancelSwitch();inside=false;towardUntil=0;panel.classList.remove('is-open');panel.setAttribute('aria-hidden','true');active=null;}
 function scheduleHide(delay=240){if(inside)return;cancelSwitch();stop();timer=setTimeout(hide,delay);}
 function position(rect){
  if(!rect||!active)return; const f=getFrame();if(!f)return;
  const vw=innerWidth,vh=innerHeight,e=12;
  const box=(x,y,w,h)=>({left:f.left+x*f.scale,top:f.top+y*f.scale,width:w*f.scale,height:h*f.scale});
  const anchor=box(rect.x,rect.y,Math.max(rect.w||0,12),Math.max(rect.h||0,12));
  const mirror=box(MIRROR.box.x,MIRROR.box.y,MIRROR.box.width,MIRROR.box.height);
  const tools=tangTools.flatMap(t=>t.hotspots.filter(h=>h.shape!=='ring').map(h=>box(h.x,h.y,h.w,h.h)));
  const drawers=[...document.querySelectorAll('.drawer.is-open,.knowledge.is-open')].map(n=>n.getBoundingClientRect());
  const width=panel.offsetWidth,height=panel.offsetHeight,cx=anchor.left+anchor.width/2,cy=anchor.top+anchor.height/2,g=30;
  let candidates=[[anchor.left-width-g,cy-height/2],[anchor.left+anchor.width+g,cy-height/2],[cx-width/2,anchor.top-height-g],[cx-width/2,anchor.top+anchor.height+g]];
  let best=null;
  for(const [x,y] of candidates){const b={left:clamp(x,e,vw-width-e),top:clamp(y,54,vh-height-e),width,height}; const dist=Math.hypot(b.left+width/2-cx,b.top+height/2-cy);const score=overlap(b,anchor)*120+overlap(b,mirror)*35+drawers.reduce((s,d)=>s+overlap(b,d)*80,0)+tools.reduce((s,d)=>s+overlap(b,d)*10,0)+dist*8; if(!best||score<best.score)best={b,score};}
  panel.style.left=Math.round(best.b.left)+'px';panel.style.top=Math.round(best.b.top)+'px';
 }
 function open(id,rect){cancelSwitch();const tool=toolById.get(id),k=toolKnowledge[id];if(!tool)return;stop();last=rect; if(active!==id){active=id;clear(panel);const i=k?.images?.[0];panel.append(el('div',{class:'tool-preview__inner'},[el('h3',{class:'tool-preview__name',text:tool.name}),...(k?.chapters?.length?k.chapters.map(c=>el('section',{class:'knowledge-section'},[el('h4',{class:'knowledge-section__title',text:c.title}),el('p',{class:'tool-preview__text',text:c.content})])):[el('p',{class:'tool-preview__text',text:k?.intro||tool.intro})]),i?el('figure',{class:'tool-preview__figure'},[el('img',{src:i.src,alt:i.title||i.name,decoding:'async'}),el('figcaption',{},[el('span',{class:'tool-preview__cap',text:i.title||i.name})])]):null]));}
 position(rect);panel.scrollTop=0;panel.classList.add('is-open');panel.setAttribute('aria-hidden','false');}
 function show(id,rect){if(inside)return;if(!active){open(id,rect);return;}if(id===active){stop();cancelSwitch();return;}stop();pending={id,rect};queueSwitch();}
 panel.addEventListener('pointerenter',()=>{inside=true;stop();cancelSwitch();});panel.addEventListener('pointerleave',()=>{inside=false;scheduleHide(130);});panel.addEventListener('wheel',e=>e.stopPropagation(),{passive:true});window.addEventListener('resize',()=>position(last));return {el:panel,show,scheduleHide,hide};
}

return {createToolPreview};
},
"src/state/tangExternal.js":function(require){
const { applyMakeupState, getState, subscribe } = require("src/store/tangStore.js");

/**
 * 梳妆台与外部页面的状态桥接。
 *   · 复原：结篇页「重返镜前」、刷新、或带 ?tang=... 直接打开时，把妆容重新穿上；
 *   · 落盘：每次换妆后写入 localStorage / sessionStorage，供直接打开时兜底；
 *   · 妆成：把状态交给外壳页（shuzhuang.html），由它跳转结篇页。
 * 序列化实现统一放在站点根目录的 js/lib/tangState.js（window.TZLState），
 * 这里只做调用；缺少该文件时页面照常可用，仅失去跨页面传递能力。
 */

function bridge() {
  return typeof window !== 'undefined' ? window.TZLState : null;
}

/** 进入页面时复原上一次的妆容；返回来源（url / storage / none） */
function restoreMakeup() {
  const api = bridge();
  if (!api) return 'none';
  const found = api.read();
  if (!found.state) return 'none';
  applyMakeupState(found.state);
  return found.source;
}

/** 订阅换妆事件，把当前妆容落盘；返回取消订阅函数 */
function persistMakeup() {
  const api = bridge();
  if (!api) return function () {};
  let last = '';
  return subscribe(function (state) {
    const raw = api.encode(state.makeup);
    if (raw === last) return; // 抽屉开合等与妆容无关的变化不重复写入
    last = raw;
    api.saveRaw(raw);
  });
}

/**
 * 妆成入镜。
 * 先把状态写进存储，再让调用方播放「镜光」过渡，最后交给外壳页跳转。
 * 若本页不在 iframe 中（直接打开 vanity/index.html），自行跳转结篇页。
 */
function finishDressing({ delay = 620, onLeave } = {}) {
  const api = bridge();
  const makeup = getState().makeup;
  const raw = api ? api.encode(makeup) : '';

  if (api) {
    api.save(makeup);
    if (raw) api.saveRaw(raw);
  }

  if (typeof onLeave === 'function') onLeave();

  window.setTimeout(function () {
    const target = '../jiepian.html' + (raw ? '?tang=' + encodeURIComponent(raw) : '');
    if (window.parent && window.parent !== window) {
      try {
        window.parent.postMessage({ type: 'tang:finish', payload: raw }, '*');
        return;
      } catch (error) {
        /* 跨域被拒绝时退回自行跳转 */
      }
    }
    window.location.href = target;
  }, delay);
}

return {restoreMakeup,persistMakeup,finishDressing};
}
};
const cache={}; function require(id){return cache[id]||(cache[id]=modules[id](require));}
require("src/main.js");
})();
