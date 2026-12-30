(function () {
  "use strict";

  var params = {};
  location.search.replace(/^\?/, "").split("&").forEach(function (pair) {
    var kv = pair.split("=");
    if (kv[0]) params[kv[0]] = decodeURIComponent(kv[1] || "");
  });

  var STEP = Math.max(1, parseFloat(params.duree) || 3) * 1000;
  var MIN_STEPS = 4;
  var MAX_ITEMS = 7;
  var REFRESH = 10 * 60 * 1000;
  var capture = "capture" in params;

  function $(id) { return document.getElementById(id); }
  var stage = $("stage");
  var slidesEl = $("slides");
  var dotsEl = $("dots");
  var showcase = $("showcase");
  var bar = $("bar");
  var fsBtn = $("fs");

  var pages = [];
  var index = 0;
  var step = 0;
  var elapsed = 0;
  var last = Date.now();
  var paused = capture;
  var snapshot = "";
  var currentShot = null;

  function fit() {
    var scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    stage.style.transform = "scale(" + scale + ")";
  }
  window.addEventListener("resize", fit);
  fit();

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function setPrice(node, value) {
    node.textContent = String(value);
    node.appendChild(el("small", "", "MRU"));
    return node;
  }

  // Long categories are split into pages of similar length.
  function buildPages(categories) {
    var out = [];
    categories.forEach(function (cat) {
      var parts = Math.ceil(cat.items.length / MAX_ITEMS);
      var size = Math.ceil(cat.items.length / parts);
      for (var p = 0; p < parts; p++) {
        out.push({
          name: cat.name,
          part: parts > 1 ? (p + 1) + "/" + parts : "",
          items: cat.items.slice(p * size, (p + 1) * size)
        });
      }
    });
    return out;
  }

  function render(data) {
    slidesEl.innerHTML = "";
    dotsEl.innerHTML = "";
    Array.prototype.slice.call(showcase.querySelectorAll(".shot")).forEach(function (s) { showcase.removeChild(s); });
    currentShot = null;
    pages = buildPages(data.categories);

    var frames = [];
    pages.forEach(function (page, i) {
      var n = page.items.length;
      page.steps = n < MIN_STEPS ? n * Math.ceil(MIN_STEPS / n) : n;
      page.node = el("section", "slide" + (n <= 5 ? " roomy" : ""));
      var title = el("h2", "title", page.name);
      if (page.part) title.appendChild(el("small", "", page.part));
      page.node.appendChild(title);
      var list = el("div", "list");
      page.node.appendChild(list);

      page.rows = [];
      page.shots = [];
      page.items.forEach(function (item) {
        var row = el("div", "row");
        row.appendChild(el("div", "name", item.name));
        row.appendChild(el("div", "leader"));
        row.appendChild(setPrice(el("div", "price"), item.price));
        list.appendChild(row);
        page.rows.push(row);

        var img = el("img", "shot");
        img.alt = item.name;
        img.src = "assets/dishes/" + item.image.replace(/\.(png|jpg|jpeg|webp)$/i, "") + ".jpg?v=3";
        showcase.insertBefore(img, showcase.firstChild);
        page.shots.push(img);
      });

      slidesEl.appendChild(page.node);
      page.dot = el("div", "dot");
      dotsEl.appendChild(page.dot);
      for (var s = 0; s < page.steps; s++) frames.push([i, s]);
    });

    window.tvFrames = frames;
    show(index < pages.length ? index : 0, 0);
  }

  function show(next, nextStep) {
    if (!pages.length) return;
    var prev = index;
    index = (next + pages.length) % pages.length;
    step = nextStep || 0;
    pages.forEach(function (page, i) {
      var base = "slide" + (page.items.length <= 5 ? " roomy" : "");
      if (i === index) page.node.className = base + " on";
      else if (i === prev) page.node.className = base + " out";
      else page.node.className = base;
      page.dot.className = "dot" + (i === index ? " on" : "");
    });
    focus();
    elapsed = 0;
    bar.style.width = "0";
  }
  window.tvShow = show;

  function focus() {
    var page = pages[index];
    var k = step % page.items.length;
    var item = page.items[k];
    page.rows.forEach(function (row, i) { row.className = "row" + (i === k ? " on" : ""); });
    if (currentShot) currentShot.className = "shot";
    currentShot = page.shots[k];
    currentShot.className = "shot on";
    $("capName").textContent = item.name;
    $("capDesc").textContent = item.desc || "";
    setPrice($("capPrice"), item.price);
  }

  setInterval(function () {
    var now = Date.now();
    var delta = Math.min(now - last, 1000);
    last = now;
    if (paused || !pages.length) return;
    var page = pages[index];
    elapsed += delta;
    var total = page.steps * STEP;
    if (elapsed >= total) { show(index + 1, 0); return; }
    bar.style.width = (elapsed / total) * 100 + "%";
    var s = Math.floor(elapsed / STEP);
    if (s !== step) { step = s; focus(); }
  }, 100);

  function load() {
    var xhr = new XMLHttpRequest();
    xhr.open("GET", "data/menu.json?t=" + Date.now());
    xhr.onload = function () {
      try {
        if (xhr.status !== 200) throw new Error(xhr.status);
        if (xhr.responseText === snapshot) return;
        render(JSON.parse(xhr.responseText));
        snapshot = xhr.responseText;
      } catch (e) { fail(); }
    };
    xhr.onerror = fail;
    xhr.send();
  }

  // Keep showing the last menu if the connection drops.
  function fail() {
    if (pages.length) return;
    slidesEl.innerHTML = "";
    slidesEl.appendChild(el("p", "error", "Chargement du menu… vérifiez la connexion internet."));
    setTimeout(load, 10000);
  }

  load();
  setInterval(load, REFRESH);

  if (capture) {
    document.body.className = "capture";
    return;
  }

  function isFull() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function toggleFull() {
    var root = document.documentElement;
    try {
      if (isFull()) {
        (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      } else {
        var req = root.requestFullscreen || root.webkitRequestFullscreen;
        var p = req && req.call(root);
        if (p && p.catch) p.catch(function () {});
      }
    } catch (e) {}
  }
  function syncFull() { document.body.classList.toggle("full", isFull()); }
  document.addEventListener("fullscreenchange", syncFull);
  document.addEventListener("webkitfullscreenchange", syncFull);
  fsBtn.addEventListener("click", toggleFull);
  stage.addEventListener("dblclick", toggleFull);

  document.addEventListener("keydown", function (e) {
    var k = e.keyCode;
    if (k === 39) show(index + 1);
    else if (k === 37) show(index - 1);
    else if (k === 32) { e.preventDefault(); paused = !paused; }
    else if (k === 70 || (k === 13 && e.target !== fsBtn)) toggleFull();
  });

  var idleTimer;
  function wake() {
    document.body.classList.remove("idle");
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () { document.body.classList.add("idle"); }, 4000);
  }
  document.addEventListener("mousemove", wake);
  wake();

  function keepAwake() {
    if (navigator.wakeLock && document.visibilityState === "visible") {
      navigator.wakeLock.request("screen").catch(function () {});
    }
  }
  document.addEventListener("visibilitychange", keepAwake);
  keepAwake();
})();
