/* ==========================================================================
   modules/nav.js — 固定导航：平滑滚动 + 随位置更新选中态
   ========================================================================== */
(function (ns) {
  "use strict";

  var dom = ns.dom;

  function init() {
    var links = dom.qa("[data-nav]");
    var site = ns.data.site();
    var sections = (site.sections || []).map(function (s) {
      var node = dom.byId(s.id);
      return node ? { nav: s.nav, node: node } : null;
    }).filter(Boolean);

    function setActive(key) {
      links.forEach(function (a) {
        var on = a.getAttribute("data-nav") === key;
        a.classList.toggle("is-active", on);
        if (on) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      });
    }

    // 依据滚动位置判断当前分区：取「顶部已越过视口上三分之一」的最后一个分区
    dom.scrollPipe(function (v) {
      var line = v.y + v.h * 0.34;
      var current = sections.length ? sections[0].nav : "home";
      for (var i = 0; i < sections.length; i++) {
        var top = sections[i].node.getBoundingClientRect().top + v.y;
        if (top <= line) current = sections[i].nav;
      }
      setActive(current);
    });

    // 点击时立即切换选中态（平滑滚动由 CSS 处理）
    links.forEach(function (a) {
      dom.on(a, "click", function () {
        setActive(a.getAttribute("data-nav"));
      });
    });

    /* ---------- 梳妆 / 关于 / 进入镜前梳妆：合并接口 ---------- */
    var routes = site.routes || {};

    function wireRoute(node, key) {
      if (!node || node.getAttribute("data-wired")) return;
      node.setAttribute("data-wired", "1");
      var href = routes[key];

      if (href) {
        // 路由已配置：变成真正的跳转
        if (node.tagName === "A") {
          node.setAttribute("href", href);
          node.removeAttribute("aria-disabled");
        } else {
          node.setAttribute("role", "link");
          node.setAttribute("tabindex", "0");
          dom.on(node, "click", function () { location.href = href; });
          dom.on(node, "keydown", function (e) {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); location.href = href; }
          });
        }
        node.classList.add("is-ready");
        return;
      }

      // 尚未合并：保持占位，点击时给一次极轻的呼吸提示
      dom.on(node, "click", function (e) {
        if (node.tagName === "A") e.preventDefault();
        var note = node.querySelector("[data-route-note]") || node;
        note.classList.remove("is-pulse");
        void note.offsetWidth;
        note.classList.add("is-pulse");
      });
    }

    dom.qa("[data-route]").forEach(function (node) {
      wireRoute(node, node.getAttribute("data-route"));
    });
  }

  ns.nav = { init: init };
})(window.TZL);
