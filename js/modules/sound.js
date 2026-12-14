/* ==========================================================================
   modules/sound.js — 卷轴展开的纸张声
   --------------------------------------------------------------------------
   仅在用户点击展开卷轴时播放一次，音量很低；没有背景音乐；
   系统「减少动态效果」开启时不播放。
   ========================================================================== */
(function (ns) {
  "use strict";

  var dom = ns.dom;
  var audio = null;

  function init() {
    var cfg = (ns.data.site().sound) || {};
    if (!cfg.enabled || !cfg.src || dom.reducedMotion()) return;

    audio = new Audio();
    audio.src = cfg.src;
    audio.preload = "auto";
    audio.volume = typeof cfg.volume === "number" ? cfg.volume : 0.15;
    audio.load();
  }

  function play() {
    if (!audio || dom.reducedMotion()) return;
    try {
      audio.currentTime = 0;
      var p = audio.play();
      if (p && p.catch) p.catch(function () { /* 自动播放策略拦截时静默失败 */ });
    } catch (e) { /* 忽略音频异常，不影响交互 */ }
  }

  ns.sound = {
    init: init,
    play: play
  };
})(window.TZL);
