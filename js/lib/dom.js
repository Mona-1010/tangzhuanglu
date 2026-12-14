/* ==========================================================================
   lib/dom.js — 极简 DOM 工具与统一的滚动帧调度
   ========================================================================== */
window.TZL = window.TZL || {};

(function (ns) {
  "use strict";

  var docEl = document.documentElement;

  var dom = {
    /* ---------- 查询 ---------- */
    q: function (sel, root) { return (root || document).querySelector(sel); },
    qa: function (sel, root) {
      return Array.prototype.slice.call((root || document).querySelectorAll(sel));
    },
    byId: function (id) { return document.getElementById(id); },

    /* ---------- 创建 ---------- */
    el: function (tag, cls, text) {
      var n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    },

    /* ---------- 事件 ---------- */
    on: function (target, type, handler, opts) {
      if (!target) return function () {};
      target.addEventListener(type, handler, opts || false);
      return function () { target.removeEventListener(type, handler, opts || false); };
    },

    /* ---------- 环境 ---------- */
    reducedMotion: function () {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    },

    viewport: function () {
      return {
        w: window.innerWidth,
        h: window.innerHeight,
        y: window.pageYOffset || docEl.scrollTop || 0
      };
    },

    /* ---------- SVG path 取样式 ---------- */
    clamp: function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); },

    /* ---------- 统一的滚动 / 尺寸帧 ---------- */
    scrollPipe: (function () {
      var subs = [];
      var ticking = false;
      var last = { w: 0, h: 0, y: 0 };

      function flush() {
        ticking = false;
        last.w = window.innerWidth;
        last.h = window.innerHeight;
        last.y = window.pageYOffset || docEl.scrollTop || 0;
        for (var i = 0; i < subs.length; i++) {
          try { subs[i](last); } catch (e) { /* 单个订阅出错不影响其他 */ }
        }
      }

      function request() {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(flush);
      }

      window.addEventListener("scroll", request, { passive: true });
      window.addEventListener("resize", request, { passive: true });
      window.addEventListener("orientationchange", request, { passive: true });

      return function (fn) {
        subs.push(fn);
        request();
        return function () {
          var i = subs.indexOf(fn);
          if (i > -1) subs.splice(i, 1);
        };
      };
    })()
  };

  ns.dom = dom;

  /* ---------- 数据访问 ---------- */
  ns.data = ns.data || {};
  ns.data.eras = function () { return window.TZL_ERAS || []; };
  ns.data.site = function () { return window.TZL_SITE || { routes: {}, sections: [], sound: {} }; };

  /* ---------- 转义 ---------- */
  ns.escape = function (s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  };
})(window.TZL);
