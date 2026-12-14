import { applyMakeupState, getState, subscribe } from '../store/tangStore.js';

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
export function restoreMakeup() {
  const api = bridge();
  if (!api) return 'none';
  const found = api.read();
  if (!found.state) return 'none';
  applyMakeupState(found.state);
  return found.source;
}

/** 订阅换妆事件，把当前妆容落盘；返回取消订阅函数 */
export function persistMakeup() {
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
export function finishDressing({ delay = 620, onLeave } = {}) {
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
