import { makeupById } from '../data/tangMakeups.js';
import { toolById } from '../data/tangTools.js';
import { isSelected, goStage, setActiveGroup, selectMakeup, closeDrawer } from '../store/tangStore.js';
import { renderToolIntro } from './toolIntro.js';
import { renderMakeupSelector } from './makeupSelector.js';
import { clear, el } from '../utils/dom.js';

/**
 * 右侧抽屉：同一容器内切换两层（器物介绍 / 妆容选择）。
 * 所选妆容的介绍与史料由左侧知识抽屉承担，这里不再跳转第三层。
 */
export function createArchiveDrawer() {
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
