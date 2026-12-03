(() => {
  const section = document.querySelector("#course-promotions");
  if (!section) return;

  const endpoint = new URL("https://musikargentina.com/musik-pruebas/escuela-api.php");
  endpoint.search = new URLSearchParams({ action: "banners", section: "courses" });
  const label = section.querySelector("[data-promo-label]");
  const title = section.querySelector("[data-promo-title]");
  const text = section.querySelector("[data-promo-text]");
  const link = section.querySelector("[data-promo-link]");
  const figure = section.querySelector("[data-promo-image]");
  const controls = section.querySelector("[data-promo-controls]");
  let banners = [];
  let current = 0;

  function render() {
    const banner = banners[current];
    label.textContent = banner.eyebrow || "PROMOCIONES MUSIK";
    title.textContent = banner.title;
    text.textContent = [banner.text, banner.meta].filter(Boolean).join(" · ");
    const relativeBase = banner.url?.startsWith("#") ? location.href : new URL("../", location.href);
    const destination = new URL(banner.url || "#catalogo", banner.url ? relativeBase : location.href);
    link.href = destination.protocol === "https:" || destination.origin === location.origin ? destination.href : "#catalogo";
    link.textContent = (banner.cta || "Ver cursos") + " →";
    const img = figure.querySelector("img");
    figure.hidden = true;
    if (banner.image) {
      const url = new URL(banner.image, endpoint);
      if (url.origin === endpoint.origin) {
        img.src = url.href;
        figure.hidden = false;
      }
    } else {
      img.removeAttribute("src");
    }
    section.style.setProperty("--promo-edge", /^#[0-9a-f]{6}$/i.test(banner.color) ? banner.color : "#00dce6");
    [...controls.children].forEach((button, index) => {
      if (index === current) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    });
  }

  fetch(endpoint, { credentials: "omit", signal: AbortSignal.timeout(8000) })
    .then(response => response.ok ? response.json() : null)
    .then(data => {
      if (!Array.isArray(data?.banners)) return;
      banners = data.banners.filter(item => item.title);
      if (!banners.length) {
        section.hidden = true;
        return;
      }
      if (banners.length > 1) {
        controls.replaceChildren(...banners.map((banner, index) => {
          const button = document.createElement("button");
          button.type = "button";
          button.setAttribute("aria-label", `Ver promoción ${index + 1}. ${banner.title}`);
          button.addEventListener("click", () => {
            current = index;
            render();
          });
          return button;
        }));
        controls.hidden = false;
      }
      render();
    })
    .catch(() => {});
})();
