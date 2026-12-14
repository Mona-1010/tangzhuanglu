/* ==========================================================================
   lib/tangState.js — 唐妆状态的跨页面传递
   --------------------------------------------------------------------------
   梳妆台（vanity/index.html，常以 iframe 形式嵌在 shuzhuang.html 内）与
   结篇页（jiepian.html）是两个独立页面，需要共享「用户当前的全部妆容选择」。

   本文件是唯一的序列化实现，三处共用：
     · shuzhuang.html —— 外壳页：转发地址栏状态、接收 iframe 的「妆成」消息
     · vanity/index.html —— 梳妆台本体：读取初始状态、每次换妆后落盘
     · jiepian.html —— 结篇页：读取状态以复原人物，返回时再带回梳妆台

   状态本身很小（14 个键，取值为素材 id），因此：
     · 优先用地址栏 ?tang=... 传递 —— 刷新、返回、新开标签都不丢
     · 其次仅用 sessionStorage 兜底 —— 同一页签内返回 / 刷新可保留，关闭页面后自动清空
   两条通道都不改变原有数据结构，只读不写妆容数据本身。
   ========================================================================== */
window.TZLState = (function () {
  "use strict";

  /* 与 vanity/src/store/tangStore.js 的 createInitialMakeupState() 一一对应 */
  var KEYS = [
    "base", "eyebrow", "eye", "blush", "lip", "foreheadYellow",
    "huadian", "mianye", "xiehong", "hair", "flower", "comb", "buyao", "hairpin"
  ];

  /* 素材 id 形如 TANG_V2_M008__2 / TANG_M007；底妆取值为 bare | powder */
  var ID_RE = /^[A-Za-z0-9_]{1,40}$/;
  var BASE_VALUES = { bare: 1, powder: 1 };
  var STORAGE_KEY = "tangzhuanglu.makeup.v1";
  var PARAM = "tang";

  function isOn(value) {
    return value !== null && value !== undefined && value !== false && value !== "";
  }

  /* ------------------------------ 序列化 ------------------------------ */

  /** 状态对象 → "base=powder&eyebrow=TANG_V2_M048&..."（无需二次转义） */
  function encode(state) {
    if (!state || typeof state !== "object") return "";
    var parts = [];
    for (var i = 0; i < KEYS.length; i++) {
      var key = KEYS[i];
      var value = state[key];
      if (!isOn(value)) continue;
      if (key === "base") {
        if (!BASE_VALUES[value]) continue;
      } else if (typeof value !== "string" || !ID_RE.test(value)) {
        continue;
      }
      parts.push(key + "=" + value);
    }
    return parts.join("&");
  }

  /** "base=powder&..." → 只含合法键值的状态片段；非法输入返回 null */
  function decode(raw) {
    if (!raw || typeof raw !== "string") return null;
    var out = {};
    var seen = false;
    var pairs = raw.split("&");
    for (var i = 0; i < pairs.length; i++) {
      if (!pairs[i]) continue;
      var at = pairs[i].indexOf("=");
      if (at < 1) continue;
      var key = pairs[i].slice(0, at).trim();
      var value = pairs[i].slice(at + 1).trim();
      if (KEYS.indexOf(key) === -1) continue;
      if (key === "base") {
        if (!BASE_VALUES[value]) continue;
      } else if (!ID_RE.test(value)) {
        continue;
      }
      out[key] = value;
      seen = true;
    }
    return seen ? out : null;
  }

  /* ------------------------------ 存取 ------------------------------ */

  function storage(area) {
    try {
      var store = window[area];
      if (!store) return null;
      var probe = "__tzl_probe__";
      store.setItem(probe, "1");
      store.removeItem(probe);
      return store;
    } catch (error) {
      return null;
    }
  }

  function readParam(name) {
    try {
      var fromSearch = new URLSearchParams(window.location.search).get(name);
      if (fromSearch) return fromSearch;
      var hash = window.location.hash || "";
      if (hash.length > 1) {
        return new URLSearchParams(hash.replace(/^#/, "")).get(name);
      }
    } catch (error) {
      /* 极旧浏览器没有 URLSearchParams：退回手工解析 */
      var m = new RegExp("[?&#]" + name + "=([^&#]+)").exec(window.location.href);
      if (m) return m[1];
    }
    return null;
  }

  /** 当前地址栏里的状态（已解码的字符串） */
  function readUrlRaw() {
    return readParam(PARAM);
  }

  /** 落盘：仅使用 sessionStorage；关闭页面后浏览器会自动清空 */
  function saveRaw(raw) {
    var local = storage("localStorage");
    if (local) {
      try { local.removeItem(STORAGE_KEY); } catch (e) { /* 清理旧版永久缓存 */ }
    }
    var session = storage("sessionStorage");
    if (!session) return false;
    try {
      session.setItem(STORAGE_KEY, raw);
      return true;
    } catch (e) {
      return false;
    }
  }

  function readStorageRaw() {
    var local = storage("localStorage");
    if (local) {
      try { local.removeItem(STORAGE_KEY); } catch (error) { /* 清理旧版永久缓存 */ }
    }
    var session = storage("sessionStorage");
    if (!session) return null;
    try {
      return session.getItem(STORAGE_KEY);
    } catch (error) {
      return null;
    }
  }

  /** 保存一个状态对象 */
  function save(state) {
    var raw = encode(state);
    if (!raw) return false;
    return saveRaw(raw);
  }

  /**
   * 读取「最可信」的状态：
   *   地址栏 > sessionStorage
   * 返回 { raw, state, source }，未找到时 state 为 null。
   */
  function read() {
    var raw = readUrlRaw();
    var source = "url";
    if (!raw) { raw = readStorageRaw(); source = raw ? "storage" : "none"; }
    var state = decode(raw);
    return { raw: raw, state: state, source: source };
  }

  /** 生成带状态的地址：jiepian.html → jiepian.html?tang=base%3D... */
  function url(page, state) {
    var raw = typeof state === "string" ? state : encode(state);
    if (!raw) return page;
    return page + (page.indexOf("?") === -1 ? "?" : "&") + PARAM + "=" + encodeURIComponent(raw);
  }

  return {
    KEYS: KEYS,
    PARAM: PARAM,
    encode: encode,
    decode: decode,
    save: save,
    saveRaw: saveRaw,
    read: read,
    readUrlRaw: readUrlRaw,
    readStorageRaw: readStorageRaw,
    url: url
  };
})();
