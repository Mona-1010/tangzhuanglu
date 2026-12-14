/* ==========================================================================
   modules/parallax.js — 首页图层视差
   --------------------------------------------------------------------------
   宣纸、站姿仕女、坐姿仕女、文字各自以不同速度位移，形成水墨长卷的层次；
   位移量与不透明度都做上限约束，避免影响正文阅读。
   ========================================================================== */
(function (ns) {
  "use strict";

  var dom = ns.dom;

  function init(root) {
    root = root || document;

    var layers = dom.qa("[data-parallax]", root).map(function (el) {
      return {
        el: el,
        speed: parseFloat(el.getAttribute("data-speed")) || 0.12,
        fade: parseFloat(el.getAttribute("data-fade")) || 0
      };
    });

    var scene = dom.q(".hero__scene", root);
    var hero = dom.q(".hero", root);
    var bg = dom.q("[data-bg-layer]", root);
    var bgSpeed = 0.035;

    if (dom.reducedMotion()) {
      layers.forEach(function (l) { l.el.style.transform = ""; l.el.style.opacity = ""; });
      return;
    }

    dom.scrollPipe(function (v) {
      // 视差只在首页范围生效，滚过之后不再计算
      var limit = v.h * 1.55;
      var y = v.y > limit ? limit : v.y;

      for (var i = 0; i < layers.length; i++) {
        var l = layers[i];
        var ty = y * l.speed;
        l.el.style.transform = "translate3d(0," + ty.toFixed(2) + "px,0)";

        if (l.fade) {
          var p = y / (v.h * 0.92);
          var o = 1 - dom.clamp(p, 0, 1) * l.fade;
          l.el.style.opacity = o.toFixed(3);
        }
      }

      if (scene && hero) {
        var progress = dom.clamp((v.y - hero.offsetHeight * 0.16) / (hero.offsetHeight * 0.79), 0, 1);
        var smooth = progress * progress * (3 - 2 * progress);
        scene.style.opacity = (1 - smooth).toFixed(4);
        scene.style.visibility = progress >= 1 ? "hidden" : "visible";
      }

      if (bg) {
        var by = Math.min(y * bgSpeed, 46);
        bg.style.transform = "translate3d(0," + by.toFixed(2) + "px,0)";
      }
    });
  }

  ns.parallax = { init: init };
})(window.TZL);
