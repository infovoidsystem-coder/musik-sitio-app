(() => {
  const header = document.querySelector(".public-header");
  const brand = header?.querySelector(".brand");
  if (!brand) return;

  const storageKey = "musik-public-language";
  const dictionaryUrl = new URL("public-en.json?v=4", document.currentScript.src);
  const root = document.documentElement;
  const brandGroup = document.createElement("div");
  brandGroup.className = "brand-language";
  brand.before(brandGroup);
  brandGroup.append(brand);
  const label = brand.querySelector("span");
  if (label) label.textContent = "ACADEMIA DE MÚSICA";

  const control = document.createElement("div");
  control.className = "site-language";
  control.setAttribute("role", "group");
  control.setAttribute("aria-label", "Idioma / Language");
  control.innerHTML = '<button type="button" lang="es" aria-label="Español" aria-pressed="true">ES</button><button type="button" lang="en" aria-label="English" aria-pressed="false">EN</button>';
  brandGroup.append(control);

  const status = document.createElement("span");
  status.className = "language-status";
  status.setAttribute("role", "status");
  brandGroup.append(status);
  const originals = new WeakMap();
  const attributes = ["aria-label", "title", "alt", "placeholder"];
  const omitted = "script, style, svg, noscript, textarea, [contenteditable], [translate=no], .site-language, .language-status";
  const normalize = (value) => value.trim().replace(/\s+/gu, " ");
  let dictionary;
  let request;
  let selected = "es";
  let desired = "es";

  function englishFor(key) {
    const english = dictionary[key];
    if (english) return english;
    const courseTitle = key.match(/^(.+) — MUSIK$/u);
    if (courseTitle && dictionary[courseTitle[1]]) return dictionary[courseTitle[1]] + " — MUSIK";
    const taggedCourse = key.match(/^(\d+ \/ )(.+)$/u);
    if (taggedCourse && dictionary[taggedCourse[2]]) return taggedCourse[1] + dictionary[taggedCourse[2]];
    const slides = key.match(/^Ver banner (\d+) · (.+)$/u);
    if (slides) return `View banner ${slides[1]} · ${dictionary[slides[2]] || slides[2]}`;
    const seats = key.match(/^(\d+) (lugar(?:es)?)( disponible(?:s)?)?$/u);
    if (seats) return `${seats[1]} ${seats[1] === "1" ? "spot" : "spots"}${seats[3] ? " left" : ""}`;
    const capacity = key.match(/^(.+) · Cupo máximo (\d+)$/u);
    if (capacity) return `${dictionary[capacity[1]] || capacity[1]} · Up to ${capacity[2]} people`;
    const equipment = key.match(/^(\d+) equipos disponibles$/u);
    if (equipment) return `${equipment[1]} items available`;
    const inquiry = key.match(/^Consultar por (.+)$/u);
    if (inquiry) return `Ask about ${dictionary[inquiry[1]] || inquiry[1]}`;
    const arrow = key.match(/^(.+?)( [→↗↓])$/u);
    if (arrow && dictionary[arrow[1]]) return dictionary[arrow[1]] + arrow[2];
    return "";
  }

  function translate(value, element) {
    if (selected === "es") return value;
    let english = englishFor(normalize(value));
    if (!english) return value;
    if (element.id === "program-title") english = english.replace(/ (\d+)$/, "\u00a0$1");
    return value.replace(/\S[\s\S]*\S|\S/u, () => english);
  }

  function update(node, key, value, element, write) {
    let values = originals.get(node);
    if (!values) originals.set(node, values = new Map());
    const previous = values.get(key);
    const original = previous?.applied === value ? previous.original : value;
    const applied = translate(original, element);
    values.set(key, { original, applied });
    if (applied !== value) write(applied);
  }

  function visit(node) {
    const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    if (!element || element.closest(omitted)) return;
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.data.trim()) update(node, "text", node.data, element, (value) => { node.data = value; });
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      for (const key of attributes) {
        if (node.hasAttribute(key)) update(node, key, node.getAttribute(key), node, (value) => node.setAttribute(key, value));
      }
    }
  }

  function translateTree(node) {
    visit(node);
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) visit(walker.currentNode);
  }

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type !== "childList") visit(mutation.target);
      else for (const node of mutation.addedNodes) translateTree(node);
    }
  });

  async function setLanguage(next) {
    desired = next;
    status.textContent = "";
    if (next === "en" && !dictionary) {
      request ??= fetch(dictionaryUrl).then((response) => {
        if (!response.ok) throw new Error("English dictionary unavailable");
        return response.json();
      });
      control.setAttribute("aria-busy", "true");
      try {
        dictionary = Object.assign(Object.create(null), await request);
      } catch {
        request = null;
        if (desired === "en") status.textContent = "No se pudo cargar el idioma. Volvé a intentar.";
        return;
      } finally {
        control.removeAttribute("aria-busy");
      }
    }
    if (desired !== next) return;
    selected = next;
    root.lang = next;
    localStorage.setItem(storageKey, next);
    for (const button of control.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.lang === next));
    }
    translateTree(document.body);
    if (document.querySelector("title")) translateTree(document.querySelector("title"));
  }

  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: attributes });
  const pageTitle = document.querySelector("title");
  if (pageTitle) observer.observe(pageTitle, { childList: true, subtree: true, characterData: true });
  control.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (button) setLanguage(button.lang);
  });
  if (localStorage.getItem(storageKey) === "en") setLanguage("en");
})();
