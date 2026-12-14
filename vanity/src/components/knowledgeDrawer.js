import { makeupKnowledge, PERIOD_TITLE_CATEGORY } from '../data/tangKnowledge.js';
import { drawerHead, evidenceFigure, paragraphs } from './drawerParts.js';
import { el, clear } from '../utils/dom.js';

/**
 * 左侧知识抽屉：所选妆容的介绍与史料。
 * 与右侧妆容选择抽屉同时存在，切换妆容时只更新内容，不反复收起。
 */
export function createKnowledgeDrawer({ onClose }) {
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
