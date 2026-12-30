// Decides before the first paint: with JavaScript the keys open, with WebGL and motion the stick works.
(function (d) {
  d.classList.add("js"); d.dataset.at = "story"; d.dataset.os = /Mac/.test(navigator.platform) && !/iPhone|iPad/.test(navigator.userAgent) && navigator.maxTouchPoints < 2 ? "mac" : /Win/.test(navigator.platform) ? "win" : /Android|iPhone|iPad/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 ? "phone" : "linux";
  window.stageLayout = function (w, h) { return h < 520 && w > h ? "low" : w / h < 0.95 || w < 760 ? "tall" : "wide"; };
  d.dataset.layout = window.stageLayout(innerWidth, innerHeight);
  try { if (!matchMedia("(prefers-reduced-motion: reduce)").matches && document.createElement("canvas").getContext("webgl2")) d.classList.add("live"); } catch (e) {}
})(document.documentElement);
