import { makeupGroups, makeupById } from '../data/tangMakeups.js';
import { toolById } from '../data/tangTools.js';

/**
 * 页面状态：人物换妆状态、右侧抽屉与左侧知识抽屉彼此独立。
 *   makeup    —— 镜中人物当前穿戴
 *   drawer    —— 右侧抽屉（器物介绍 / 妆容选择）
 *   knowledge —— 左侧知识抽屉（所选妆容的介绍与史料）
 */
export function createInitialMakeupState() {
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

const ACCESSORIES = ['flower', 'comb', 'buyao', 'hairpin'];
function enforceHair(makeup) {
  if (!makeup.hair) for (const key of ACCESSORIES) makeup[key] = null;
}
const listeners = new Set();

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  for (const fn of listeners) fn(store);
}

export function getState() {
  return store;
}

/** 当前分组里选中的值（用于选中态渲染） */
export function isSelected(groupKey, option, makeup) {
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

export function selectMakeup(makeupId) {
  const option = makeupById.get(makeupId);
  if (!option) return;
  if (ACCESSORIES.includes(option.category) && !store.makeup.hair) return;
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

  enforceHair(store.makeup);
  // 换妆即展开对应知识与史料；取消选择则收回
  if (store.drawer.activeMakeupId && store.makeup[key] !== false && store.makeup[key] !== null) {
    openKnowledge(store.drawer.activeMakeupId);
  } else {
    closeKnowledgeState();
  }
  emit();
}

/** 直接切换某个分组的选中项（供「取消」等操作使用） */
export function clearCategory(category) {
  const group = makeupGroups[category];
  if (!group) return;
  if (category === 'base') return; // 底妆始终二选一
  store.makeup[group.stateKey] = group.mode === 'toggle' ? false : null;
  enforceHair(store.makeup);
  if (store.drawer.activeMakeupId && makeupById.get(store.drawer.activeMakeupId)?.category === category) {
    store.drawer.activeMakeupId = null;
  }
  if (store.knowledge.makeupId && makeupById.get(store.knowledge.makeupId)?.category === category) {
    closeKnowledgeState();
  }
  emit();
}

export function openTool(toolId) {
  const tool = toolById.get(toolId);
  if (!tool) return;
  store.drawer.isOpen = true;
  store.drawer.toolId = toolId;
  store.drawer.stage = tool.hasMakeup ? 'makeup-select' : 'tool-intro';
  const groups = tool.groups || [];
  store.drawer.activeGroup = groups.find(key=>pickSelectedInGroup(makeupGroups[key])) || groups[0] || null;
  const group = store.drawer.activeGroup ? makeupGroups[store.drawer.activeGroup] : null;
  store.drawer.activeMakeupId = group ? pickSelectedInGroup(group) : null;
  if (store.drawer.activeMakeupId) openKnowledge(store.drawer.activeMakeupId);
  else closeKnowledgeState();
  emit();
}

function pickSelectedInGroup(group) {
  const value = store.makeup[group.stateKey];
  if (!value || value === true) return null;
  if (group.stateKey === 'base') return value === 'powder' ? 'TANG_M006' : 'TANG_M007';
  return value;
}

export function setActiveGroup(groupKey) {
  store.drawer.activeGroup = groupKey;
  const group = makeupGroups[groupKey];
  store.drawer.activeMakeupId = group ? pickSelectedInGroup(group) : null;
  // 切换分组时，若新分组已有选择则同步更新知识内容，否则收回
  if (store.drawer.activeMakeupId) openKnowledge(store.drawer.activeMakeupId);
  else closeKnowledgeState();
  emit();
}

export function goStage(stage) {
  store.drawer.stage = stage;
  if (stage !== 'makeup-select') closeKnowledgeState();
  emit();
}

export function closeKnowledge() {
  closeKnowledgeState();
  emit();
}

export function closeDrawer() {
  store.drawer.isOpen = false;
  closeKnowledgeState();
  emit();
}

/**
 * 用外部传入的状态复原人物（结篇页「重返镜前」、刷新页面、直接带参打开）。
 * 只接受当前素材表中真实存在、且所属分组正确的选项；无法识别的键值一律忽略，
 * 因此旧链接或残缺参数不会让人物出现错误图层。
 */
export function applyMakeupState(partial) {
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

  enforceHair(next);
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
export function resetMakeup() {
  store.makeup = createInitialMakeupState();
  store.drawer.activeMakeupId = store.drawer.activeGroup
    ? pickSelectedInGroup(makeupGroups[store.drawer.activeGroup])
    : null;
  closeKnowledgeState();
  emit();
}

export function isPristine(makeup = store.makeup) {
  const init = createInitialMakeupState();
  return Object.keys(init).every((k) => makeup[k] === init[k]);
}
