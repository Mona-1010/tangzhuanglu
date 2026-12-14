/* ==========================================================================
   app.js — 启动
   ========================================================================== */
(function (ns) {
  "use strict";

  function boot() {
    if (ns.parallax) ns.parallax.init();
    if (ns.eras) ns.eras.init();
    if (ns.viewer) ns.viewer.init();
    if (ns.nav) ns.nav.init();
    if (ns.sound) ns.sound.init();

    // 深链：index.html#zaoshi/sheng-tang 直接打开对应画卷
    var m = /^#zaoshi\/(.+)$/.exec(location.hash);
    if (m && ns.viewer) {
      ns.viewer.open(decodeURIComponent(m[1]));
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(window.TZL);
