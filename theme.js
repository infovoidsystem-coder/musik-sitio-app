(() => {
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  const asset = (path) => new URL(path, scriptUrl).href;
  const scriptUrl = document.currentScript.src;
  const layout = document.createElement("link");
  layout.rel = "stylesheet";
  layout.href = asset("public-layout.css?v=3");
  document.head.append(layout);
  const language = document.createElement("script");
  language.src = asset("public-language.js?v=3");
  document.head.append(language);
  if (!document.querySelector('link[data-musik-hardware]')) {
    const hardware = document.createElement('link');
    hardware.rel = 'stylesheet';
    hardware.dataset.musikHardware = 'true';
    hardware.href = location.pathname.includes('/programas/') ? '../public-hardware.css?v=1' : 'public-hardware.css?v=1';
    document.head.append(hardware);
    const lilac = document.createElement('link');
    lilac.rel = 'stylesheet';
    lilac.href = location.pathname.includes('/programas/') ? '../light-lilac.css?v=2' : 'light-lilac.css?v=2';
    document.head.append(lilac);
    const navState = document.createElement('link');
    navState.rel = 'stylesheet';
    navState.href = location.pathname.includes('/programas/') ? '../nav-state.css?v=1' : 'nav-state.css?v=1';
    document.head.append(navState);
  }
  const storageKey = "musik-public-theme";
  const fontStorageKey = "musik-public-font-size";
  const root = document.documentElement;
  const saved = localStorage.getItem(storageKey);
  const initial = saved === "light" || saved === "dark" ? saved : "dark";

  const applyTheme = (theme) => {
    root.dataset.siteTheme = theme;
    localStorage.setItem(storageKey, theme);
    const button = document.querySelector(".site-theme-toggle");
    if (button) {
      const isLight = theme === "light";
      button.innerHTML = `<span>${isLight ? "☾" : "☀"}</span><b>${isLight ? "Oscuro" : "Claro"}</b>`;
      button.setAttribute("aria-label", isLight ? "Cambiar a modo oscuro" : "Cambiar a modo claro");
      button.setAttribute("aria-pressed", String(isLight));
    }
  };

  const applyFontSize = (size) => {
    const next = ["normal", "medium", "large"].includes(size) ? size : "normal";
    root.dataset.fontSize = next;
    localStorage.setItem(fontStorageKey, next);
    document.querySelectorAll(".font-size-option").forEach(button => {
      const active = button.dataset.fontSize === next;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    const factor = next === "large" ? 1.2 : next === "medium" ? 1.1 : 1;
    root.style.setProperty("--public-text-scale", factor);
    const elements = document.querySelectorAll("main p,main h1,main h2,main h3,main h4,main li,main label,main small,main .product-copy a,footer p,footer a");
    elements.forEach(element => {
      if (element.matches(`
        .club-hero h1, #program-title, .catalog-hero h1, .shop-hero h1,
        .news-main h3, .program-main h3, .program-grid h3, .service-card h3, .app-copy h2,
        :is(.booking, .club-downloads, .home-downloads, .events) .section-head h2,
        .about-heading h2, :is(.about-history, .about-team, .founder-copy) h3,
        .plan h3[data-price]
      `)) return;
      if (!element.dataset.musikBaseSize) element.dataset.musikBaseSize = String(parseFloat(getComputedStyle(element).fontSize));
      element.style.fontSize = `${Number(element.dataset.musikBaseSize) * factor}px`;
    });
  };

  const mount = () => {
    if (document.querySelector(".site-theme-toggle")) return;
    root.classList.add("public-site");
    const tools = document.createElement("div");
    tools.className = "site-tools";
    tools.setAttribute("aria-label", "Apariencia y tamaño del texto");
    tools.innerHTML = '<div class="font-size-control" role="group" aria-label="Tamaño del texto"><button class="font-size-option" type="button" data-font-size="normal" aria-label="Texto normal">A</button><button class="font-size-option" type="button" data-font-size="medium" aria-label="Texto mediano">A+</button><button class="font-size-option" type="button" data-font-size="large" aria-label="Texto grande">A++</button></div>';
    const button = document.createElement("button");
    button.className = "site-theme-toggle";
    button.type = "button";
    button.addEventListener("click", () => applyTheme(root.dataset.siteTheme === "light" ? "dark" : "light"));
    tools.querySelectorAll(".font-size-option").forEach(option => option.addEventListener("click", () => applyFontSize(option.dataset.fontSize)));
    tools.append(button);
    const header = document.querySelector(".public-header");
    const clubButton = header?.querySelector(".cdj-load");
    if (header) header.insertBefore(tools, clubButton || null);
    else document.body.append(tools);
    document.querySelectorAll(".public-header nav, .mobile-nav").forEach(nav => {
      const links = [...nav.querySelectorAll("a[href]")];
      if (links.some(link => new URL(link.href).pathname.endsWith("/escuela.html"))) return;
      const school = document.createElement("a");
      school.href = asset("escuela.html");
      if (nav.matches(".mobile-nav")) school.innerHTML = '<i aria-hidden="true">▱</i><span>Escuela</span>';
      else school.textContent = "Escuela";
      const after = links.find(link => new URL(link.href).pathname.endsWith("/programas/index.html")) ||
        links.find(link => link.textContent.trim() === "Cursos");
      if (after) after.after(school);
      else nav.append(school);
    });
    if (header && !document.querySelector(".mobile-nav")) header.classList.add("needs-mobile-menu");
    applyTheme(initial);
    applyFontSize(localStorage.getItem(fontStorageKey) || "normal");
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    const pathName = (url) => url.pathname.replace(/\/index\.html$/, "/");
    const navLinks = document.querySelectorAll(".public-header nav a, .mobile-nav a");
    const syncNav = () => {
      const current = new URL(location.href);
      for (const link of navLinks) {
        const destination = new URL(link.href);
        const onProgram = document.body.hasAttribute("data-program") && destination.pathname.endsWith("/programas/index.html");
        const defaultSection = current.pathname.endsWith("/club.html") ? "#app" : "#inicio";
        const active = (pathName(destination) === pathName(current) &&
          (destination.hash || defaultSection) === (current.hash || defaultSection)) || onProgram;
        link.classList.toggle("active", active);
        if (active) link.setAttribute("aria-current", destination.hash ? "location" : "page");
        else link.removeAttribute("aria-current");
      }
    };
    const scrollToSection = () => {
      const id = location.hash.slice(1);
      const target = id && id !== "inicio" ? document.getElementById(id) : null;
      const firstSection = document.querySelector("main > section, main > article");
      const sticky = header && ["fixed", "sticky"].includes(getComputedStyle(header).position);
      const onTop = !target || target === firstSection;
      const top = onTop ? 0 : Math.max(0, target.getBoundingClientRect().top + scrollY - (sticky ? header.offsetHeight : 0));
      scrollTo({ top, left: 0, behavior: "instant" });
      syncNav();
    };
    const alignAfterLayout = () => requestAnimationFrame(() => requestAnimationFrame(scrollToSection));
    if (!document.querySelector(".musik-page-transition")) {
      const transition = document.createElement("div");
      transition.className = "musik-page-transition";
      transition.setAttribute("aria-hidden", "true");
      document.body.append(transition);
      document.addEventListener("click", event => {
        const link = event.target.closest("a[href]");
        if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
        const url = new URL(link.href, location.href);
        if (url.origin !== location.origin) return;
        if (pathName(url) === pathName(location) && (url.search === location.search || !url.search)) {
          event.preventDefault();
          if (url.hash !== location.hash) history.pushState(null, "", location.pathname + location.search + url.hash);
          alignAfterLayout();
          return;
        }
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        event.preventDefault();
        transition.classList.add("active");
        setTimeout(() => { location.href = url.href; }, 280);
      });
    }
    addEventListener("hashchange", alignAfterLayout);
    addEventListener("popstate", alignAfterLayout);
    addEventListener("pageshow", (event) => {
      if (event.persisted) document.querySelector(".musik-page-transition")?.classList.remove("active");
      alignAfterLayout();
    });
    alignAfterLayout();
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, {once:true});
  else mount();
})();
