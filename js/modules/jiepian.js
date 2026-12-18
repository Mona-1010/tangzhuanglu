/* ==========================================================================
   modules/jiepian.js — 第三部分 · 结篇页
   --------------------------------------------------------------------------
   · 读取妆容状态（地址栏 / 本地存储）→ 在展镜中复原同一形象；
   · 生成镜缘纹样（与梳妆台铜镜同形的多边形）；
   · 保存形象：按图层顺序在 Canvas 上重绘，输出透明背景高清 PNG；
   · 重返镜前：带着当前妆容回到梳妆台。
   依赖：js/lib/dom.js、js/lib/tangState.js、vanity/src/jiepian.bundle.js
   ========================================================================== */
(function (ns) {
  "use strict";

  var dom = ns.dom;

  function stamp() {
    var now = new Date();
    function pad(value) { return value < 10 ? "0" + value : String(value); }
    return now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) +
      "-" + pad(now.getHours()) + pad(now.getMinutes());
  }

  function download(blob, filename) {
    var link = document.createElement("a");
    var url = URL.createObjectURL(blob);
    link.href = url;
    link.download = filename;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 6000);
  }


  function buildRoundRim(svg) {
    if (!svg) return;
    svg.setAttribute('viewBox', '0 0 100 100');
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    var NS = 'http://www.w3.org/2000/svg';
    function node(tag, attrs) {
      var el = document.createElementNS(NS, tag);
      for (var key in attrs) {
        if (attrs[key] != null) el.setAttribute(key, String(attrs[key]));
      }
      return el;
    }

    var defs = node('defs', {});
    var metal = node('linearGradient', { id: 'jpRoundMetal', x1: '0', y1: '0', x2: '1', y2: '1' });
    [['0', '#d8b683'], ['0.18', '#bf985f'], ['0.42', '#8c6738'], ['0.62', '#745028'], ['0.82', '#a8804b'], ['1', '#d8bc93']].forEach(function (stop) {
      var s = node('stop', { offset: stop[0], 'stop-color': stop[1] });
      metal.appendChild(s);
    });
    var glow = node('radialGradient', { id: 'jpRoundGlow', cx: '0.35', cy: '0.22', r: '0.9' });
    glow.appendChild(node('stop', { offset: '0', 'stop-color': 'rgba(255,248,232,0.55)' }));
    glow.appendChild(node('stop', { offset: '0.55', 'stop-color': 'rgba(255,248,232,0.08)' }));
    glow.appendChild(node('stop', { offset: '1', 'stop-color': 'rgba(255,248,232,0)' }));
    defs.appendChild(metal);
    defs.appendChild(glow);
    svg.appendChild(defs);

    svg.appendChild(node('circle', { cx: 50, cy: 50, r: 46.2, fill: 'none', stroke: 'rgba(120,90,54,0.08)', 'stroke-width': 4.6 }));
    svg.appendChild(node('circle', { cx: 50, cy: 50, r: 44.2, fill: 'none', stroke: 'url(#jpRoundMetal)', 'stroke-width': 6.2 }));
    svg.appendChild(node('circle', { cx: 50, cy: 50, r: 44.9, fill: 'none', stroke: 'rgba(64,42,20,0.46)', 'stroke-width': 0.8 }));
    svg.appendChild(node('circle', { cx: 50, cy: 50, r: 42.9, fill: 'none', stroke: 'rgba(255,246,226,0.4)', 'stroke-width': 0.7 }));
    svg.appendChild(node('circle', { cx: 50, cy: 50, r: 44.1, fill: 'none', stroke: 'rgba(255,247,228,0.76)', 'stroke-width': 0.65, 'stroke-linecap': 'round', 'stroke-dasharray': '0.1 3.1', opacity: '0.72' }));
    svg.appendChild(node('circle', { cx: 50, cy: 50, r: 43.8, fill: 'none', stroke: 'rgba(255,248,232,0.16)', 'stroke-width': 4.5 }));
    ;[[50,6.5],[93.5,50],[50,93.5],[6.5,50]].forEach(function (pt) {
      var g = node('g', { transform: 'translate(' + pt[0] + ' ' + pt[1] + ')' });
      g.appendChild(node('circle', { r: 2.9, fill: 'rgba(58,38,18,0.28)' }));
      g.appendChild(node('circle', { r: 2.35, fill: 'rgba(240,220,186,0.62)' }));
      [0,45,90,135].forEach(function (deg) {
        g.appendChild(node('ellipse', { rx: 2.5, ry: 1, transform: 'rotate(' + deg + ')', fill: 'rgba(88,58,28,0.56)' }));
      });
      g.appendChild(node('circle', { r: 0.72, fill: 'rgba(66,42,20,0.76)' }));
      svg.appendChild(g);
    });
  }

  function renderSwatches(host, items) {
    if (!host) return;
    host.textContent = "";

    if (!items.length) {
      var empty = dom.el("span", "jp-caption__empty", "尚未施妆，可重返镜前择妆");
      host.appendChild(empty);
      return;
    }

    items.forEach(function (item) {
      var wrap = dom.el("span", "jp-swatch");
      var label = dom.el("em", null, item.label);
      wrap.appendChild(label);
      wrap.appendChild(document.createTextNode(item.name));
      host.appendChild(wrap);
    });
  }

  function init() {
    var api = window.TZLState || null;
    var tang = window.TZL_TANG || null;

    var found = api ? api.read() : { state: null, raw: "", source: "none" };
    var makeup = found.state || {};

    var glass = dom.byId("jp-glass");
    var portraitHost = dom.byId("jp-portrait");
    var rim = dom.byId("jp-rim");
    var swatchHost = dom.byId("jp-swatches");
    var note = dom.byId("jp-note");
    var saveBtn = dom.byId("jp-save");
    var backBtn = dom.byId("jp-back");
    var navVanity = dom.byId("jp-nav-vanity");

    /* ---------------- 展镜：人物与镜缘 ---------------- */
    var relayout = function () {};

    if (tang && glass && portraitHost) {
      var mounted = tang.mountPortrait({ host: portraitHost, glass: glass, makeup: makeup });
      relayout = mounted.relayout;
      glass.style.clipPath = 'circle(50% at 50% 50%)';
      glass.style.webkitClipPath = 'circle(50% at 50% 50%)';
      buildRoundRim(rim);

      /* 视口尺寸变化、字体到位后重新换算一次比例 */
      if (window.ResizeObserver) {
        new window.ResizeObserver(function () { relayout(); }).observe(glass);
      } else {
        dom.scrollPipe(relayout);
      }
      window.addEventListener("load", relayout);
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () { relayout(); });
      }
    }

    renderSwatches(swatchHost, tang ? tang.describe(makeup) : []);
    var archives = dom.byId("jp-selected-archives");
    if (archives && tang && tang.selectedArchives) {
      var entries = tang.selectedArchives(makeup);
      if (!entries.length) archives.appendChild(dom.el("p","jp-archive-empty","尚未施妆。重返镜前，即可选择妆饰。"));
      entries.forEach(function(entry){
        var article=dom.el("article","jp-archive");
        var heading=dom.el("div","jp-archive-header");
        if(entry.label!==entry.name)heading.appendChild(dom.el("span","jp-archive-category",entry.label));
        heading.appendChild(dom.el("h2","jp-archive-title",entry.name));
        if(entry.period)heading.appendChild(dom.el("span","jp-archive-period",entry.period));
        article.appendChild(heading);
        if(entry.summary)article.appendChild(dom.el("p","jp-archive-copy",entry.summary));
        archives.appendChild(article);
      });
    }

    /* 以本地文件方式（file://）打开时，浏览器会把本地图片视为跨源，
       画布无法导出；这里提前说明，避免点击后才看到失败提示。 */
    if (note && saveBtn && window.location.protocol === "file:") {
      note.textContent = "本地文件方式打开时导出不可用，请用本地服务器打开";
      saveBtn.title = "以本地服务器方式打开后可导出透明背景高清 PNG";
    }

    /* ---------------- 重返镜前：带上校验后的妆容 ---------------- */
    var cleanMakeup = tang && tang.sanitize ? tang.sanitize(makeup) : makeup;
    var backUrl = api ? api.url("index.html", cleanMakeup) : "index.html";
    if (navVanity) navVanity.setAttribute("href", backUrl);
    if (backBtn) {
      dom.on(backBtn, "click", function () { window.location.href = backUrl; });
    }

    /* ---------------- 保存形象 ---------------- */
    if (saveBtn && tang) {
      var label = saveBtn.querySelector(".jp-btn__label");
      var labelText = label ? label.textContent : "";
      var hintText = note ? note.textContent : "";
      var timer = 0;

      function restore(delay) {
        window.clearTimeout(timer);
        timer = window.setTimeout(function () {
          saveBtn.removeAttribute("data-state");
          saveBtn.disabled = false;
          if (label) label.textContent = labelText;
          if (note) note.textContent = hintText;
        }, delay || 2600);
      }

      function fail(reason) {
        saveBtn.removeAttribute("data-state");
        saveBtn.disabled = false;
        if (label) label.textContent = "无法保存";
        if (note) {
          /* file:// 打开时浏览器把本地图片视为跨源，画布会被污染而无法导出 */
          note.textContent = window.location.protocol === "file:"
            ? "本地文件方式打开时浏览器禁止导出图片，请用本地服务器打开后重试"
            : "未能生成图片，请稍后再试";
        }
        if (window.console && reason) console.warn("[唐妆录] 保存形象失败：", reason);
        restore(6000);
      }

      dom.on(saveBtn, "click", function () {
        if (saveBtn.getAttribute("data-state") === "busy") return;
        saveBtn.setAttribute("data-state", "busy");
        saveBtn.disabled = true;
        if (label) label.textContent = "生成中…";
        if (note) note.textContent = "正在按图层重绘，请稍候";

        tang.renderPng(makeup, 2).then(function (result) {
          return new Promise(function (resolve, reject) {
            try {
              result.canvas.toBlob(function (value) {
                if (value) resolve(value);
                else reject(new Error("toBlob 返回空"));
              }, "image/png");
            } catch (error) {
              reject(error);
            }
          });
        }).then(function (blob) {
          download(blob, "唐妆录-唐妆-" + stamp() + ".png");
          saveBtn.removeAttribute("data-state");
          saveBtn.disabled = false;
          if (label) label.textContent = "已保存";
          if (note) {
            note.textContent = "高清 PNG · 透明背景 · " + Math.round(blob.size / 1024) + " KB";
          }
          restore(3200);
        }).catch(function (error) {
          fail(error);
        });
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }

  ns.jiepian = { init: init };
})(window.TZL);
