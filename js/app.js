const catsEl = document.getElementById("cats");
const menuEl = document.getElementById("menu");
const toTop = document.getElementById("totop");

function formatPrice(value) {
  return `${value} MRU`;
}

function card(item) {
  const base = item.image.replace(/\.(png|jpg|jpeg|webp)$/i, "");
  const imgSrc = `assets/dishes/${base}.jpg?v=3`;
  return `
    <article class="card">
      <img class="thumb" src="${imgSrc}" alt="${item.name}" loading="lazy"
           onerror="if(!this.dataset.retry){this.dataset.retry=1;this.src='assets/dishes/${base}.png';}else{this.replaceWith(Object.assign(document.createElement('div'),{className:'thumb fallback',textContent:'7'}));}" />
      <div class="info">
        <div class="row">
          <h3 class="name">${item.name}</h3>
          <p class="price">${formatPrice(item.price)}</p>
        </div>
        <p class="desc">${item.desc}</p>
      </div>
    </article>
  `;
}

function render(data) {
  catsEl.innerHTML = data.categories
    .map((cat, i) => `<button class="cat-btn${i === 0 ? " active" : ""}" data-target="${cat.id}" type="button">${cat.name}</button>`)
    .join("");

  menuEl.innerHTML = data.categories
    .map(
      (cat) => `
      <section class="section" id="${cat.id}">
        <div class="section-head">
          <h2>${cat.name}</h2>
          <div class="rule"></div>
        </div>
        <div class="grid">
          ${cat.items.map(card).join("")}
        </div>
      </section>`
    )
    .join("");

  catsEl.addEventListener("click", (event) => {
    const btn = event.target.closest(".cat-btn");
    if (!btn) return;
    document.querySelectorAll(".cat-btn").forEach((b) => b.classList.toggle("active", b === btn));
    document.getElementById(btn.dataset.target)?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  const sections = [...document.querySelectorAll(".section")];
  const buttons = [...document.querySelectorAll(".cat-btn")];
  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      buttons.forEach((b) => b.classList.toggle("active", b.dataset.target === visible.target.id));
    },
    { rootMargin: "-30% 0px -55% 0px", threshold: [0.1, 0.25, 0.5] }
  );
  sections.forEach((s) => observer.observe(s));
}

fetch("data/menu.json")
  .then((r) => r.json())
  .then(render)
  .catch(() => {
    menuEl.innerHTML = "<p style='padding:24px;color:#b7aa96'>Impossible de charger le menu.</p>";
  });

window.addEventListener("scroll", () => {
  toTop.classList.toggle("show", window.scrollY > 500);
});
toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
