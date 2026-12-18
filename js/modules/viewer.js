/* ==========================================================================
   modules/viewer.js — 展开卷轴：动画编排 + 内容模板
   --------------------------------------------------------------------------
   展开过程分四步，保证「卷轴展开感」而不是弹窗放大：
     ① 帘幕淡入（宣纸罩）
     ② 卷轴本体就位（仍处于闭合：左右轴杆并拢在中央）
     ③ 左右轴杆向两端移动，中间纸面按需揭示
     ④ 内容淡入
   收起与切换时期均为反向过程，绝不直接拉伸整张卷轴图片。
   ========================================================================== */
(function (ns) {
  "use strict";

  var dom = ns.dom;
  var esc = ns.escape;

  var T = {
    veil: 380,
    rodOpen: 1350,
    rodClose: 780,
    rodSwap: 640,
    out: 1250
  };

  var st = { open: false, busy: false, index: -1, trigger: null, timers: [] };
  var el = {};

  /* ---------------------------------------------------------------- 工具 */

  function cache() {
    el.viewer = dom.byId("viewer");
    el.unroll = dom.byId("unroll");
    el.sheet = dom.byId("sheet");
    el.sheetMobile = dom.byId("sheet-mobile");
    el.row = dom.byId("eras-row");
  }

  function later(fn, ms) {
    st.timers.push(window.setTimeout(fn, ms));
  }

  function clearTimers() {
    st.timers.forEach(window.clearTimeout);
    st.timers.length = 0;
  }

  function eras() { return ns.data.eras(); }

  function wrapIndex(i) {
    var n = eras().length;
    if (!n) return -1;
    return ((i % n) + n) % n;
  }

  /* ---------------------------------------------------------- 内容模板 */

  function sheetHTML(era) {
    var src = (era.sources && era.sources[0]) || {
      image: null, title: "史料图片待补入", credit: ""
    };

    var paras = (era.intro || []).map(function (t) {
      return "<p>" + esc(t) + "</p>";
    }).join("");

    var frameInner = src.image
      ? '<img src="' + esc(src.image) + '" alt="' + esc(src.title) + '" loading="lazy">'
      : '<span class="source__empty">' + esc(src.title) + "</span>";

    return '' +
      '<div class="sheet__text">' +
        '<h2 class="sheet__name" id="viewer-title">' + esc(era.label) + "</h2>" +
        '<p class="sheet__period">' + esc(era.period) + "</p>" +
        '<span class="sheet__rule" aria-hidden="true"></span>' +
        '<div class="sheet__body">' + paras + "</div>" +
      "</div>" +
      '<div class="sheet__aside">' +
        '<figure class="source">' +
          '<div class="source__frame">' + frameInner + "</div>" +
          '<figcaption class="source__caption">' +
            '<p class="source__title">' + esc(src.title) + "</p>" +
            (src.credit ? '<p class="source__meta">' + esc(src.credit) + "</p>" : "") +
          "</figcaption>" +
        "</figure>" +
      "</div>";
  }

  function render(era) {
    var html = sheetHTML(era);
    if (el.sheet) el.sheet.innerHTML = html;
    if (el.sheetMobile) {
      el.sheetMobile.innerHTML = html;
      // 窄屏副本与原模板同源，去掉重复的 id，避免文档内 id 冲突
      var dup = el.sheetMobile.querySelector("#viewer-title");
      if (dup) dup.removeAttribute("id");
    }
  }

  /* ------------------------------------------------------------ 滚动锁 */

  function lockScroll(on) {
    var root = document.documentElement;
    if (on) {
      // 隐藏页面滚动条会让内容区变宽，补上等宽的右侧内边距避免跳版
      var sbw = window.innerWidth - root.clientWidth;
      document.body.style.overflow = "hidden";
      if (sbw > 0) document.body.style.paddingRight = sbw + "px";
      root.classList.add("is-viewing");
    } else {
      document.body.style.overflow = "";
      document.body.style.paddingRight = "";
      root.classList.remove("is-viewing");
    }
  }

  /* -------------------------------------------------------------- 焦点 */

  function focusables() {
    return dom.qa(".site-nav [data-nav], .site-nav__back, .viewer__step, .viewer__close");
  }

  function focusFirst() {
    var list = focusables();
    if (list.length) {
      try { list[list.length - 1].focus({ preventScroll: true }); }
      catch (e) { list[list.length - 1].focus(); }
    }
  }

  function trapTab(e) {
    if (e.key !== "Tab") return;
    var list = focusables();
    if (!list.length) return;
    var first = list[0], last = list[list.length - 1];
    if (list.indexOf(document.activeElement) === -1) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
      return;
    }
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  }

  /* ------------------------------------------------------- 地址栏深链 */

  function setHash(id) {
    if (!window.history || !window.history.replaceState) return;
    var next = id ? "#zaoshi/" + id : "#zaoshi";
    if (location.hash === next) return;
    try {
      history.replaceState(null, "", location.pathname + location.search + next);
    } catch (e) { /* file:// 下可能受限，忽略 */ }
  }

  /* ------------------------------------------------------------ 展开 */

  function open(indexOrId, trigger) {
    if (!el.viewer) return;

    var list = eras();
    if (!list.length) return;

    var idx = typeof indexOrId === "number" ? wrapIndex(indexOrId) : -1;
    if (idx < 0) {
      list.forEach(function (era, i) { if (era.id === indexOrId) idx = i; });
    }
    if (idx < 0) return;

    if (st.open) { step(idx - st.index); return; }
    if (st.busy) return;

    st.busy = true;
    st.open = true;
    st.index = idx;
    st.trigger = trigger || null;

    var era = list[idx];
    render(era);

    // 复位为闭合状态
    el.unroll.classList.remove("is-open", "is-swapping", "is-closing");

    el.viewer.hidden = false;
    lockScroll(true);
    dom.qa(".site-nav [data-nav]").forEach(function(a) { var on = a.getAttribute("data-nav") === "eras"; a.classList.toggle("is-active", on); if(on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });

    // 由被点击卷轴的位置带一点向上的落位感，避免生硬跳变
    var dy = 0;
    if (trigger && trigger.getBoundingClientRect) {
      var r = trigger.getBoundingClientRect();
      var cy = r.top + r.height / 2;
      dy = dom.clamp((cy - window.innerHeight / 2) * 0.34, -84, 84);
    }
    el.unroll.style.transform = "translate3d(0," + dy.toFixed(1) + "px,0) scale(0.94)";

    // 强制一次样式计算，确保后续过渡从闭合位开始
    void el.unroll.offsetWidth;

    el.viewer.classList.add("is-open");
    el.unroll.classList.add("is-visible");

    window.requestAnimationFrame(function () {
      el.unroll.style.transform = "translate3d(0,0,0) scale(1)";
    });

    if (ns.sound && ns.sound.play) ns.sound.play();
    setHash(era.id);

    // ② → ③ 卷轴开始展卷
    later(function () {
      el.unroll.classList.add("is-open");
    }, Math.round(T.veil * 0.45));

    // 收起按钮淡入之后再接管焦点，避免聚焦到不可见的控件
    later(function () {
      focusFirst();
    }, 620);

    later(function () {
      st.busy = false;
    }, T.veil * 0.45 + T.rodOpen + 60);
  }

  /* ------------------------------------------------------------ 收起 */

  function close(opt) {
    if (!st.open) return;
    // 展开过程中也允许立即收起，动画会从当前帧反向进行
    if (el.unroll.classList.contains("is-closing")) return;
    clearTimers();
    st.busy = true;

    var trigger = st.trigger;

    el.unroll.classList.add("is-closing");
    el.unroll.classList.remove("is-open");

    later(function () {
      el.viewer.classList.remove("is-open");
      el.unroll.classList.remove("is-visible");
      el.unroll.style.transform = "";
    }, T.rodClose);

    later(function () {
      el.viewer.hidden = true;
      el.unroll.classList.remove("is-closing");
      lockScroll(false);
      st.open = false;
      st.busy = false;
      st.index = -1;
      st.trigger = null;
      if (opt && opt.target) {
        location.hash = opt.target;
        var dest = document.getElementById(opt.target.slice(1));
        if (dest) dest.scrollIntoView({behavior: "smooth"});
      } else if (!(opt && opt.silent)) setHash(null);
      if (trigger && trigger.focus && !(opt && opt.silent)) {
        try { trigger.focus({ preventScroll: true }); } catch (e) { trigger.focus(); }
      }
    }, T.out + 120);
  }

  /* -------------------------------------------------------- 切换时期 */

  function step(delta) {
    if (!st.open || st.busy || !delta) return;
    var next = wrapIndex(st.index + delta);
    if (next < 0 || next === st.index) return;

    st.busy = true;
    el.unroll.classList.add("is-swapping");
    el.unroll.classList.remove("is-open");

    later(function () {
      st.index = next;
      render(eras()[next]);
      el.unroll.classList.remove("is-swapping");
      void el.unroll.offsetWidth;
      el.unroll.classList.add("is-open");
      setHash(eras()[next].id);
      if (ns.sound && ns.sound.play) ns.sound.play();
    }, T.rodSwap);

    later(function () {
      st.busy = false;
    }, T.rodSwap + T.rodOpen + 60);
  }

  /* -------------------------------------------------------------- 绑定 */

  function bind() {
    dom.qa(".site-nav [data-nav]").forEach(function (node) {
      dom.on(node, "click", function (e) {
        if (!st.open) return;
        var href = node.getAttribute("href");
        if (!href || href.charAt(0) !== "#") return;
        e.preventDefault();
        close({silent: true, target: href});
      });
    });
    dom.qa("[data-viewer-close]").forEach(function (node) {
      dom.on(node, "click", function () { close(); });
    });

    dom.qa("[data-era-step]").forEach(function (node) {
      dom.on(node, "click", function () {
        step(parseInt(node.getAttribute("data-era-step"), 10) || 0);
      });
    });

    dom.on(document, "keydown", function (e) {
      if (!st.open) return;
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      if (e.key === "ArrowRight") { e.preventDefault(); step(1); return; }
      if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); return; }
      trapTab(e);
    });

    dom.on(window, "hashchange", function () {
      var m = /^#zaoshi\/(.+)$/.exec(location.hash);
      if (m) {
        if (!st.open) open(decodeURIComponent(m[1]));
      } else if (st.open && location.hash !== "#zaoshi/" + (eras()[st.index] || {}).id) {
        if (location.hash.indexOf("#zaoshi/") !== 0) close({ silent: true });
      }
    });
  }

  /* -------------------------------------------------------------- init */

  function init() {
    cache();
    if (!el.viewer) return;
    bind();
  }

  ns.viewer = {
    init: init,
    open: open,
    close: close,
    step: step,
    isOpen: function () { return st.open; }
  };
})(window.TZL);
