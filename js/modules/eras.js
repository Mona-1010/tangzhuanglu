/* ==========================================================================
   modules/eras.js — 妆史：五个闭合卷轴入口
   --------------------------------------------------------------------------
   复用同一张闭合卷轴透明 PNG，时期名称以真实网页文字叠加；
   轴身与穗子分层，便于悬停时穗子单独轻摆。
   ========================================================================== */
(function (ns) {
  "use strict";

  var dom = ns.dom;

  /* 穗子长度的细微差异，让五个卷轴不显得机械 */
  var TASSEL_K = [1.0, 0.955, 1.018, 0.972, 0.996];

  function build(era, index) {
    var btn = dom.el("button", "scroll-item");
    btn.type = "button";
    btn.setAttribute("data-era", era.id);
    btn.setAttribute("data-era-index", String(index));
    btn.setAttribute("aria-label", "展开「" + era.label + "」卷轴");
    btn.style.setProperty("--k", String(TASSEL_K[index % TASSEL_K.length]));

    var body = dom.el("span", "scroll-item__body");
    var bodyImg = dom.el("img");
    bodyImg.src = "assets/img/scroll-closed-body.png";
    bodyImg.alt = "";
    bodyImg.width = 379;
    bodyImg.height = 1436;
    bodyImg.decoding = "async";
    body.appendChild(bodyImg);

    var label = dom.el("span", "scroll-item__label", era.label);
    label.setAttribute("aria-hidden", "true");

    var tassel = dom.el("span", "scroll-item__tassel");
    var tasselImg = dom.el("img");
    tasselImg.src = "assets/img/scroll-closed-tassel.png";
    tasselImg.alt = "";
    tasselImg.width = 379;
    tasselImg.height = 296;
    tasselImg.decoding = "async";
    tassel.appendChild(tasselImg);

    btn.appendChild(body);
    btn.appendChild(tassel);
    btn.appendChild(label);

    return btn;
  }

  function init() {
    var row = dom.byId("eras-row");
    if (!row) return;

    var eras = ns.data.eras();
    var frag = document.createDocumentFragment();

    eras.forEach(function (era, i) {
      frag.appendChild(build(era, i));
    });
    row.appendChild(frag);

    /* 卷轴进入视口时依次浮现 */
    if (dom.reducedMotion() || !("IntersectionObserver" in window)) {
      row.classList.add("is-in");
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            row.classList.add("is-in");
            io.disconnect();
          }
        });
      }, { threshold: 0.16, rootMargin: "0px 0px -8% 0px" });
      io.observe(row);
    }

    /* 点击卷轴 → 展开画卷 */
    dom.on(row, "click", function (e) {
      var item = e.target.closest ? e.target.closest(".scroll-item") : null;
      if (!item) return;
      var idx = parseInt(item.getAttribute("data-era-index"), 10);
      if (isNaN(idx)) return;
      if (ns.viewer && ns.viewer.open) ns.viewer.open(idx, item);
    });
  }

  ns.eras = { init: init };
})(window.TZL);
