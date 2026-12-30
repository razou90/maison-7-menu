(function () {
  "use strict";

  var params = {};
  location.search.replace(/^\?/, "").split("&").forEach(function (pair) {
    var kv = pair.split("=");
    if (kv[0]) params[kv[0]] = decodeURIComponent(kv[1] || "");
  });

  var DURATION = Math.max(3, parseFloat(params.duree) || 12) * 1000;
  var REFRESH = 10 * 60 * 1000;
  var MAX_ITEMS = 10;
  var capture = "capture" in params;

  var stage = document.getElementById("stage");
  var slidesEl = document.getElementById("slides");
  var dotsEl = document.getElementById("dots");
  var bar = document.getElementById("bar");
  var fsBtn = document.getElementById("fs");

  var slides = [];
  var dots = [];
  var index = 0;
  var elapsed = 0;
  var last = Date.now();
  var paused = capture;
  var snapshot = "";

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

  // Split long categories evenly and pair two short neighbouring ones.
  function buildPages(categories) {
    var chunks = [];
    categories.forEach(function (cat) {
      if (!cat.items.length) return;
      var parts = Math.ceil(cat.items.length / MAX_ITEMS);
      var size = Math.ceil(cat.items.length / parts);
      for (var i = 0; i < cat.items.length; i += size) {
        chunks.push({ name: cat.name, items: cat.items.slice(i, i + size) });
      }
    });
    var pages = [];
    for (var j = 0; j < chunks.length; j++) {
      var a = chunks[j];
      var b = chunks[j + 1];
      if (b && a.items.length <= 4 && b.items.length <= 4 && a.items.length + b.items.length <= 8) {
        pages.push([a, b]);
        j++;
      } else {
        pages.push([a]);
      }
    }
    return pages;
  }

  function card(item, photoWidth) {
    var node = el("article", "item");
    var photo = el("div", "photo");
    if (photoWidth) photo.style.width = photoWidth + "px";
    var img = el("img");
    img.alt = item.name;
    img.src = "assets/dishes/" + item.image.replace(/\.(png|jpg|jpeg|webp)$/i, "") + ".jpg?v=3";
    img.onerror = function () { img.style.visibility = "hidden"; };
    photo.appendChild(img);

    var info = el("div", "info");
    info.appendChild(el("div", "name", item.name));
    var price = el("div", "price", String(item.price));
    price.appendChild(el("small", "", "MRU"));
    info.appendChild(price);

    node.appendChild(photo);
    node.appendChild(info);
    return node;
  }

  function group(chunk, paired) {
    var n = chunk.items.length;
    var node = el("section", "group");
    var title = el("div", "title");
    title.appendChild(el("h2", "", chunk.name));
    title.appendChild(el("div", "rule"));
    node.appendChild(title);

    var items = el("div", "items");
    var photoWidth = 0;
    if ((!paired && n <= 5) || (paired && n <= 2)) {
      node.className += n === 5 || paired ? " tall five" : " tall";
    } else {
      var cols = paired ? 1 : 2;
      var rows = Math.max(3, Math.ceil(n / cols));
      var dense = rows >= 5;
      var gap = dense ? 14 : 24;
      var rowHeight = (680 - gap * (rows - 1)) / rows;
      photoWidth = Math.round(rowHeight * 1.25);
      node.className += dense ? " rows dense" : " rows";
      items.style.gridTemplateColumns = "repeat(" + cols + ", minmax(0, 1fr))";
      items.style.gridTemplateRows = "repeat(" + rows + ", minmax(0, 1fr))";
      items.style.gridAutoFlow = "column";
    }
    chunk.items.forEach(function (item) { items.appendChild(card(item, photoWidth)); });
    node.appendChild(items);
    return node;
  }

  function render(data) {
    slidesEl.innerHTML = "";
    dotsEl.innerHTML = "";
    slides = [];
    dots = [];
    buildPages(data.categories).forEach(function (page) {
      var slide = el("div", "slide");
      page.forEach(function (chunk) { slide.appendChild(group(chunk, page.length > 1)); });
      slidesEl.appendChild(slide);
      slides.push(slide);
      var dot = el("div", "dot");
      dotsEl.appendChild(dot);
      dots.push(dot);
    });
    window.tvSlideCount = slides.length;
    show(index < slides.length ? index : 0);
  }

  function show(next) {
    if (!slides.length) return;
    var prev = index;
    index = (next + slides.length) % slides.length;
    slides.forEach(function (slide, i) {
      slide.className = "slide" + (i === index ? " on" : i === prev ? " out" : "");
      dots[i].className = "dot" + (i === index ? " on" : "");
    });
    elapsed = 0;
    bar.style.width = "0";
  }
  window.tvShow = show;

  setInterval(function () {
    var now = Date.now();
    var delta = Math.min(now - last, 1000);
    last = now;
    if (paused || !slides.length) return;
    elapsed += delta;
    bar.style.width = Math.min(100, (elapsed / DURATION) * 100) + "%";
    if (elapsed >= DURATION) show(index + 1);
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
    if (slides.length) return;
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
