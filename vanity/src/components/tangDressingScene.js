import { MIRROR, SCENE } from '../data/tangSceneLayout.js';
import { makeupById, makeupGroups, resolveLayers, tangMakeups } from '../data/tangMakeups.js';
import {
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
} from '../store/tangStore.js';
import { createArchiveDrawer } from './archiveDrawer.js';
import { createKnowledgeDrawer } from './knowledgeDrawer.js';
import { createMirrorPortrait, preloadLayers } from './mirrorPortrait.js';
import { createToolHotspots } from './toolHotspots.js';
import { createToolPreview } from './toolPreview.js';
import { finishDressing, persistMakeup, restoreMakeup } from '../state/tangExternal.js';
import { el, svgEl } from '../utils/dom.js';

/**
 * 唐代梳妆场景：背景 + 镜中人物 + 透明热区 + 右侧选择抽屉 + 左侧知识抽屉。
 * 只组装，不持有业务状态；状态全部来自 store，便于后续朝代复用。
 */
export function mountTangScene(root = document.body) {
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
