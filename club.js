const defaultEvents = [
  {
    id: 1,
    type: "clase",
    label: "CLASE",
    day: "30",
    month: "OCT",
    time: "19:00",
    title: "DJ Inicial · Clase abierta",
    place: "Musik Studio",
    capacity: 8,
    booked: 3,
    enabled: true,
  },
  {
    id: 2,
    type: "practica",
    label: "PRÁCTICA",
    day: "02",
    month: "NOV",
    time: "18:30",
    title: "Open Decks + feedback",
    place: "Cabina principal",
    capacity: 6,
    booked: 4,
    enabled: true,
  },
  {
    id: 3,
    type: "evento",
    label: "EVENTO",
    day: "08",
    month: "NOV",
    time: "23:30",
    title: "Musik Club Night",
    place: "Ubicación a confirmar",
    capacity: 30,
    booked: 24,
    enabled: true,
  },
  {
    id: 4,
    type: "clase",
    label: "MASTERCLASS",
    day: "12",
    month: "NOV",
    time: "20:00",
    title: "Hybrid DJ Performance",
    place: "Musik Lab",
    capacity: 10,
    booked: 10,
    enabled: true,
  },
  {
    id: 5,
    type: "practica",
    label: "PRÁCTICA",
    day: "16",
    month: "NOV",
    time: "17:00",
    title: "Vinyl Sunday",
    place: "Sala analógica",
    capacity: 5,
    booked: 2,
    enabled: true,
  },
  {
    id: 6,
    type: "evento",
    label: "STREAM",
    day: "21",
    month: "NOV",
    time: "21:00",
    title: "Producer Listening Session",
    place: "Online",
    capacity: 50,
    booked: 18,
    enabled: true,
  },
];
const loadEvents = () =>
  JSON.parse(localStorage.getItem("musik-events") || "null") || defaultEvents;
let events = loadEvents(),
  selectedEvent = null,
  currentFilter = "all";
const grid = document.querySelector("#booking-grid");
function render() {
  grid.innerHTML =
    events
      .filter(
        (e) =>
          e.enabled && (currentFilter === "all" || e.type === currentFilter),
      )
      .map((e) => {
        const left = e.capacity - e.booked,
          status = left === 0 ? "none" : left <= 3 ? "low" : "",
          text = left === 0 ? "Sin cupos" : `${left} lugares`;
        return `<article class="booking-card ${left === 0 ? "sold-out" : ""}"><div class="booking-card-head"><span class="booking-type">${e.label}</span><span class="spots ${status}">${text}</span></div><div class="booking-date">${e.day} <small>${e.month} · ${e.time} H</small></div><h3>${e.title}</h3><p>${e.place} · Cupo máximo ${e.capacity}</p><button data-reserve="${e.id}" ${left === 0 ? "disabled" : ""}>${left === 0 ? "Lista completa" : "Reservar mi lugar →"}</button></article>`;
      })
      .join("") || "<p>No hay fechas disponibles en esta categoría.</p>";
  grid
    .querySelectorAll("[data-reserve]")
    .forEach((b) => (b.onclick = () => openBooking(b.dataset.reserve)));
}
document.querySelectorAll("[data-booking-filter]").forEach(
  (btn) =>
    (btn.onclick = () => {
      document
        .querySelectorAll("[data-booking-filter]")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentFilter = btn.dataset.bookingFilter;
      render();
    }),
);
const memberDialog = document.querySelector("#member-dialog"),
  bookingDialog = document.querySelector("#booking-dialog"),
  toast = document.querySelector(".toast");
let toastTimer;
function showToast(m) {
  toast.textContent = m;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}
document.querySelectorAll("[data-member]").forEach(
  (b) =>
    (b.onclick = () => {
      if (window.MusikAuth.user)
        window.open("member.html", "_blank", "noopener");
      else memberDialog.showModal();
    }),
);
document.querySelector("#member-dialog .modal-close").onclick = () =>
  memberDialog.close();
const googleLogin = document.querySelector("#google-login"),
  authStatus = document.querySelector("#auth-status"),
  clubAuthForm = document.querySelector("#club-register");
googleLogin.remove();
authStatus.remove();
document.querySelector("#member-dialog .modal-separator")?.remove();
document.querySelector("#member-dialog h2").textContent =
  "Ingresá a Musik Club";
document.querySelector("#member-dialog h2+p").textContent =
  "Ingresá con tu cuenta de alumno o solicitá acceso al Club. MUSIK revisa cada solicitud.";
clubAuthForm.innerHTML =
  '<label>Nombre completo <small>solo si solicitás acceso por primera vez</small><input name="name" autocomplete="name" placeholder="Tu nombre"></label><label>Email<input name="email" type="email" autocomplete="username" required placeholder="vos@email.com"></label><label>Contraseña<input name="password" type="password" autocomplete="current-password" minlength="8" required placeholder="Mínimo 8 caracteres"></label><button class="btn primary" type="submit">Iniciar sesión →</button><p class="member-auth-feedback" role="status" aria-live="polite"></p><button class="auth-register" id="member-register" type="button">Solicitar ingreso al Club</button>';
const memberAuthFeedback = clubAuthForm.querySelector(".member-auth-feedback");
const setMemberAuthFeedback = (message, type = "error") => {
  memberAuthFeedback.textContent = message;
  memberAuthFeedback.dataset.type = type;
};
const friendlyAuthError = (error) => {
  const message = String(error?.message || "").toLowerCase();
  if (message.includes("invalid login credentials"))
    return "Email o contraseña incorrectos.";
  if (
    message.includes("failed to fetch") ||
    message.includes("network") ||
    message.includes("timeout")
  )
    return "El servicio de acceso no está disponible en este momento. No es un problema de tu contraseña.";
  if (message.includes("email not confirmed"))
    return "Primero confirmá tu email desde el mensaje que te enviamos.";
  return error?.message || "No pudimos iniciar sesión.";
};
const clubAuth = window.MusikAuth;
const requestButton = document.querySelector("#member-register");
const enrollmentInvite = new URLSearchParams(location.search).get("invite") === "1";
const saveClubRequest = async () => {
  const state = await clubAuth.requestClubAdmission();
  const messages = {
    pending: "Tu solicitud está pendiente de revisión por MUSIK.",
    approved: "Tu acceso al Club está aprobado.",
    denied: "Tu solicitud no fue aprobada. Contactá a MUSIK si necesitás ayuda.",
  };
  setMemberAuthFeedback(messages[state] || "No pudimos comprobar tu solicitud.", "success");
  return state;
};
const processClubRequest = async () => {
  if (clubAuth?.user?.user_metadata?.club_request === true) await saveClubRequest();
};
if (!enrollmentInvite) {
  Promise.resolve(clubAuth?.ready).then(processClubRequest).catch(error =>
    setMemberAuthFeedback(friendlyAuthError(error)),
  );
}
const restoredAccessMessage = sessionStorage.getItem("musik-access-message");
const entryParams = new URLSearchParams(location.search);
const requestedFromLink = entryParams.get("solicitud") === "1" || entryParams.get("ingresar") === "1";
if (restoredAccessMessage || requestedFromLink) {
  sessionStorage.removeItem("musik-access-message");
  if (restoredAccessMessage) setMemberAuthFeedback(restoredAccessMessage);
  if (!memberDialog.open) memberDialog.showModal();
}
document.querySelectorAll("[data-club-request]").forEach(button => {
  button.onclick = () => {
    if (!memberDialog.open) memberDialog.showModal();
  };
});
clubAuthForm.onsubmit = async (event) => {
  event.preventDefault();
  const form = new FormData(clubAuthForm),
    button = clubAuthForm.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = "Ingresando…";
  setMemberAuthFeedback("Verificando tu cuenta…", "loading");
  try {
    await Promise.race([
      window.MusikAuth.signInPassword(
        String(form.get("email")).trim(),
        String(form.get("password")),
      ),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Authentication timeout")), 12000),
      ),
    ]);
    await processClubRequest();
    setMemberAuthFeedback("Acceso correcto. Abriendo tu panel…", "success");
    location.assign(installedApp ? "member.html?app=1" : "member.html");
  } catch (error) {
    const message = friendlyAuthError(error);
    setMemberAuthFeedback(message);
    showToast(message);
  } finally {
    button.disabled = false;
    button.textContent = "Iniciar sesión →";
  }
};
requestButton.onclick = async () => {
  if (clubAuth.user) {
    try { await saveClubRequest(); }
    catch (error) { setMemberAuthFeedback(friendlyAuthError(error)); }
    return;
  }
  const form = new FormData(clubAuthForm),
    name = String(form.get("name") || "").trim(),
    email = String(form.get("email") || "").trim(),
    password = String(form.get("password") || "");
  if (!name || !email || password.length < 8) {
    const message = "Completá nombre, email y una contraseña de 8 caracteres.";
    setMemberAuthFeedback(message);
    showToast(message);
    return;
  }
  try {
    requestButton.disabled = true;
    setMemberAuthFeedback("Preparando tu solicitud…", "loading");
    const result = await clubAuth.signUpPassword(name, email, password, { clubRequest: true });
    if (result.session) {
      await saveClubRequest();
    } else {
      setMemberAuthFeedback("Revisá tu email para confirmar la cuenta y enviar la solicitud.", "success");
    }
  } catch (error) {
    const message = error.message || "No pudimos crear la cuenta.";
    setMemberAuthFeedback(message);
    showToast(message);
  } finally {
    requestButton.disabled = false;
  }
};

document.querySelector("#google-logout").onclick = () =>
  window.MusikAuth.signOut();
function openBooking(id) {
  if (window.MusikAuth.configured && !window.MusikAuth.user) {
    if (!memberDialog.open) memberDialog.showModal();
    showToast("Ingresá como miembro para reservar.");
    return;
  }
  selectedEvent = events.find((e) => String(e.id) === String(id));
  if (!selectedEvent) {
    showToast("La fecha cambió. Actualizá la agenda e intentá nuevamente.");
    events = loadEvents();
    render();
    return;
  }
  document.querySelector("#booking-title").textContent = selectedEvent.title;
  document.querySelector("#booking-summary").innerHTML =
    `<strong>${selectedEvent.day} ${selectedEvent.month} · ${selectedEvent.time} h</strong><br>${selectedEvent.place}<br>${selectedEvent.capacity - selectedEvent.booked} lugares disponibles`;
  const bookingForm=document.querySelector('#booking-form'),user=window.MusikAuth?.user,meta=user?.user_metadata||{},cached=user?JSON.parse(localStorage.getItem('musik-member-profiles')||'{}')[user.id]||{}:{};
  bookingForm.elements.name.value=meta.full_name||meta.name||cached.name||'';
  bookingForm.elements.artist_name.value=meta.artist_name||cached.artist_name||'';
  bookingForm.elements.email.value=user?.email||'';
  bookingDialog.showModal();
}
document.querySelector(".booking-close").onclick = () => bookingDialog.close();
document.querySelector("#booking-form").onsubmit = async (e) => {
  e.preventDefault();
  const user = window.MusikAuth?.user,
    client = window.MusikAuth?.client,
    fields = e.currentTarget.elements,
    submit = e.currentTarget.querySelector('button[type="submit"]');
  if (window.MusikAuth?.configured && !user) {
    bookingDialog.close();
    memberDialog.showModal();
    showToast("Ingresá como miembro para reservar.");
    return;
  }
  const meta = user?.user_metadata || {},
    entry = {
      id: crypto.randomUUID(),
      user_id: user?.id || null,
      member_email: user?.email || String(fields.email?.value || ""),
      member_name:
        meta.full_name ||
        meta.name ||
        String(fields.name?.value || "Miembro MUSIK"),
      member_artist_name:
        meta.artist_name || String(fields.artist_name?.value || "").trim(),
      event_key: String(selectedEvent.id),
      booking_type: selectedEvent.type,
      title: selectedEvent.title,
      day: selectedEvent.day,
      month: selectedEvent.month,
      time_label: selectedEvent.time,
      place: selectedEvent.place,
      status: "confirmed",
      created_at: new Date().toISOString(),
    };
  if (user) {
    const profiles = JSON.parse(localStorage.getItem("musik-member-profiles") || "{}");
    profiles[user.id] = {
      ...(profiles[user.id] || {}),
      name: entry.member_name,
      artist_name: entry.member_artist_name,
      email: entry.member_email,
      updated_at: new Date().toISOString(),
    };
    localStorage.setItem("musik-member-profiles", JSON.stringify(profiles));
  }
  submit.disabled = true;
  submit.textContent = "Confirmando…";
  try {
    let saved = false;
    if (user && client) {
      let { error } = await client.from("club_bookings").insert(entry);
      if (error && /member_artist_name|column/i.test(error.message || "")) {
        const compatibleEntry = { ...entry };
        delete compatibleEntry.member_artist_name;
        ({ error } = await client.from("club_bookings").insert(compatibleEntry));
      }
      if (error?.code === "23505")
        throw new Error("Ya tenés una reserva para esta actividad.");
      if (error) throw new Error(error.code === "42501"
        ? "Necesitás la aprobación de MUSIK para reservar."
        : "No pudimos guardar la reserva. Intentá nuevamente.");
      saved = true;
    }
    if (!saved) {
      const bookings = JSON.parse(
        localStorage.getItem("musik-club-bookings") || "[]",
      );
      if (
        bookings.some(
          (item) =>
            item.member_email === entry.member_email &&
            item.event_key === entry.event_key &&
            item.status === "confirmed",
        )
      )
        throw new Error("Ya tenés una reserva para esta actividad.");
      bookings.unshift(entry);
      localStorage.setItem("musik-club-bookings", JSON.stringify(bookings));
      const notifications = JSON.parse(
        localStorage.getItem("musik-member-notifications") || "[]",
      );
      notifications.unshift({
        id: crypto.randomUUID(),
        user_id: entry.user_id,
        member_email: entry.member_email,
        type: "booking",
        title: "Reserva confirmada",
        body: `${entry.title} · ${entry.day} ${entry.month} · ${entry.time_label} h · ${entry.place}`,
        booking_id: entry.id,
        created_at: new Date().toISOString(),
      });
      localStorage.setItem(
        "musik-member-notifications",
        JSON.stringify(notifications),
      );
    }
    const i = events.findIndex((x) => x.id === selectedEvent.id);
    events[i].booked++;
    localStorage.setItem("musik-events", JSON.stringify(events));
    bookingDialog.close();
    e.currentTarget.reset();
    render();
    showToast("Reserva confirmada. Ya aparece en tu panel ✓");
    if ("Notification" in window && Notification.permission === "granted")
      new Notification("MUSIK · Reserva confirmada", {
        body: `${entry.title} · ${entry.day} ${entry.month}, ${entry.time_label} h`,
      });
  } catch (error) {
    showToast(error.message || "No pudimos confirmar la reserva.");
  } finally {
    submit.disabled = false;
    submit.textContent = "Confirmar mi lugar →";
  }
};
window.addEventListener("storage", (e) => {
  if (e.key === "musik-events") {
    events = loadEvents();
    render();
  }
});
let installPrompt = null;
const installButton = document.querySelector("#install-button"),
  isIos = /iphone|ipad|ipod/i.test(navigator.userAgent),
  isStandalone =
    matchMedia("(display-mode: standalone)").matches ||
    navigator.standalone === true;
const installGuide = document.createElement("dialog");
installGuide.className = "install-guide";
installGuide.innerHTML = `<button class="modal-close" aria-label="Cerrar">×</button><span class="kicker">INSTALAR MUSIK CLUB</span><h2>${isIos ? "Instalala desde Safari" : "Llevá MUSIK a tu inicio"}</h2><p>${isIos ? "Apple requiere confirmar la instalación desde el menú Compartir." : "Se instalará como una app y podrás abrirla directamente desde tu teléfono."}</p><ol>${isIos ? "<li>Abrí esta página con Safari.</li><li>Tocá el botón Compartir.</li><li>Elegí “Agregar a pantalla de inicio”.</li><li>Confirmá tocando “Agregar”.</li>" : "<li>Tocá “Instalar ahora”.</li><li>Confirmá la instalación del navegador.</li><li>Abrí MUSIK desde tu pantalla de inicio.</li>"}</ol><button class="btn primary" data-trigger-install>${isIos ? "Ver pasos para instalar" : "Instalar ahora →"}</button><button class="btn ghost" data-close-install>Ahora no</button>`;
document.body.append(installGuide);
installGuide
  .querySelectorAll(".modal-close,[data-close-install]")
  .forEach((button) => (button.onclick = () => installGuide.close()));
const installAction = installGuide.querySelector("[data-trigger-install]");
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installPrompt = e;
  installButton.textContent = "Instalar Musik Club →";
  if (!isIos) installAction.textContent = "Instalar ahora →";
});
window.addEventListener("appinstalled", () => {
  installPrompt = null;
  document.body.classList.add("app-installed");
  showToast("Musik Club quedó instalada ✓");
});
if (isStandalone) document.body.classList.add("app-installed");
const runInstallFlow = async () => {
  if (isStandalone) {
    location.href = "member.html";
    return;
  }
  if (installPrompt) {
    installPrompt.prompt();
    const result = await installPrompt.userChoice;
    if (result.outcome === "accepted") installPrompt = null;
    return;
  }
  if (!installGuide.open) installGuide.showModal();
};
installButton.onclick = runInstallFlow;
installAction.onclick = async () => {
  if (installPrompt) {
    installGuide.close();
    await runInstallFlow();
  }
};
const qrInstallVisit = new URLSearchParams(location.search).get("install") === "1";
if (qrInstallVisit && !isStandalone)
  setTimeout(() => {
    if (!installGuide.open) installGuide.showModal();
  }, 450);
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("sw.js", { scope: "./" });
render();
if (new URLSearchParams(location.search).get("admin") === "1")
  memberDialog.showModal();
const installedApp =
  matchMedia("(display-mode: standalone)").matches ||
  navigator.standalone === true ||
  new URLSearchParams(location.search).get("app") === "1";
if (installedApp) {
  document.body.classList.add("installed-app");
  const appSplash = document.querySelector("#app-splash"),
    splashStartedAt = performance.now(),
    finishAppSplash = async () => {
      const minimumDuration = 1750,
        remaining = Math.max(0, minimumDuration - (performance.now() - splashStartedAt));
      if (remaining) await new Promise((resolve) => setTimeout(resolve, remaining));
      appSplash?.classList.add("leaving");
      await new Promise((resolve) => setTimeout(resolve, 420));
      appSplash?.remove();
    };
  const openInstalledLogin = () => {
    if (!memberDialog.open) memberDialog.showModal();
  };
  const resolveInstalledSession = async () => {
    const auth = window.MusikAuth;
    if (!auth?.configured || !auth.client) {
      await finishAppSplash();
      openInstalledLogin();
      return;
    }
    try {
      await Promise.race([
        auth.ready,
        new Promise((resolve) => setTimeout(resolve, 8000)),
      ]);
    } catch {}
    await finishAppSplash();
    if (auth.user && !restoredAccessMessage && !enrollmentInvite && !requestedFromLink) {
      location.replace("member.html?app=1");
      return;
    }
    if (!enrollmentInvite) openInstalledLogin();
  };
  resolveInstalledSession();
}

/* Navegación directa del Club, sin enlaces duplicados. */
const clubDesktopNav = document.querySelector(".club-top .desktop-nav");
if (clubDesktopNav)
  clubDesktopNav.innerHTML =
    '<a href="index.html">Inicio</a><a href="#nosotros">Nosotros</a><a href="programas/index.html">Cursos</a><a href="#agenda">Reservas</a><a class="active" href="#app">Club</a><a href="#descargas">Descargas</a><a href="shop.html">Shop</a>';
const clubMobileNav = document.querySelector(".mobile-nav");
if (clubMobileNav)
  clubMobileNav.innerHTML =
    '<a href="index.html">⌂<span>Inicio</span></a><a href="#nosotros">◎<span>Nosotros</span></a><a href="programas/index.html">▤<span>Cursos</span></a><a href="#agenda">▣<span>Reservas</span></a><a class="active" href="#app">♫<span>Club</span></a><a href="#descargas">⇩<span>Descargas</span></a><a href="shop.html">◆<span>Shop</span></a>';

/* Historia, equipo y dirección artística de MUSIK. */
const clubHero = document.querySelector(".club-hero");
const aboutSection = document.createElement("section");
aboutSection.className = "club-about section";
aboutSection.id = "nosotros";
aboutSection.innerHTML = `
  <div class="about-heading">
    <div><span class="kicker">NOSOTROS / MUSIK</span><h2>Una escuela nacida<br><em>desde la cabina.</em></h2></div>
    <p>MUSIK es una academia de DJs y productores donde la técnica, la práctica y la identidad artística se trabajan como una sola experiencia.</p>
  </div>
  <div class="about-story">
    <article class="about-history">
      <span class="about-number">01</span><small>NUESTRA HISTORIA</small>
      <h3>Formación con cultura de club.</h3>
      <p>La escuela surge de una vida dedicada a la música y de una idea concreta: acercar al aula la experiencia real de la cabina. En MUSIK cada recorrido combina fundamentos, tecnología, escucha y práctica para que cada alumno pueda construir un sonido propio.</p>
      <p>Hoy la academia reúne formación para DJs y productores, encuentros, masterclasses y una comunidad que continúa aprendiendo dentro y fuera de clase.</p>
      <div class="about-values">
        <span><b>PRÁCTICA</b>Aprender haciendo</span><span><b>IDENTIDAD</b>Encontrar tu sonido</span><span><b>COMUNIDAD</b>Crecer con otros</span>
      </div>
    </article>
    <div class="about-founder artist-switch">
      <div class="artist-picker" role="group" aria-label="Elegí un perfil artístico">
        <button type="button" aria-pressed="true" aria-controls="artist-hernan">Hernán Paredes</button>
        <button type="button" aria-pressed="false" aria-controls="artist-groovero">Groovero</button>
        <button type="button" aria-pressed="false" aria-controls="artist-skyser">Skyser</button>
      </div>
      <article class="artist-profile" id="artist-hernan" aria-labelledby="artist-hernan-name">
        <div class="founder-photo"><img src="assets/hernan-paredes-dj.png" alt="Hernán Paredes tocando en una cabina de DJ" loading="lazy"></div>
        <div class="founder-copy">
          <small>CEO · OWNER</small>
          <h3 id="artist-hernan-name">Hernán Paredes</h3>
          <p class="artist-genres">Techno · Tech House</p>
          <p>DJ, productor, coach y director de MUSIK, con más de 30 años de trayectoria profesional. Su experiencia une técnica de mezcla, lectura de pista, selección musical y formación personalizada.</p>
          <p>También publica música como Groovero y Skyser.</p>
          <p>Como fundador, guía a cada alumno a desarrollar criterio, seguridad en cabina e identidad artística.</p>
          <div class="artist-links" role="group" aria-label="Redes de Hernán Paredes">
            <a href="https://www.instagram.com/djhernanparedes/" target="_blank" rel="noopener noreferrer">Instagram ↗</a>
            <a href="https://soundcloud.com/hernan-paredes" target="_blank" rel="noopener noreferrer">SoundCloud ↗</a>
            <a href="https://www.beatport.com/artist/hernan-paredes/23833" target="_blank" rel="noopener noreferrer">Beatport ↗</a>
            <a href="https://www.youtube.com/channel/UCrYnzPaaihfzNQ7EXgznLXw" target="_blank" rel="noopener noreferrer">YouTube de MUSIK ↗</a>
          </div>
        </div>
      </article>
      <article class="artist-profile" id="artist-groovero" aria-labelledby="artist-groovero-name" hidden>
        <div class="founder-photo"><img src="assets/groovero-dj.png" alt="Groovero tocando en una cabina de DJ" loading="lazy"></div>
        <div class="founder-copy">
          <h3 id="artist-groovero-name">Groovero</h3>
          <p class="artist-genres">House · Tech House · Progressive House</p>
          <p>El alias de Hernán Paredes para explorar el groove del house.</p>
          <div class="artist-links" role="group" aria-label="Redes de Groovero">
            <a href="https://www.youtube.com/watch?v=ksL81qOf4Cs" target="_blank" rel="noopener noreferrer">DJ set en YouTube ↗</a>
            <a href="https://audiomack.com/groovero" target="_blank" rel="noopener noreferrer">Audiomack ↗</a>
          </div>
        </div>
      </article>
      <article class="artist-profile" id="artist-skyser" aria-labelledby="artist-skyser-name" hidden>
        <div class="founder-photo"><img src="assets/skyser-portrait-v3.png" width="1024" height="1536" alt="Retrato de Skyser en un túnel de luces de neón" loading="lazy"></div>
        <div class="founder-copy">
          <h3 id="artist-skyser-name">Skyser</h3>
          <p class="artist-genres">Progressive House</p>
          <p>Alias de Hernán Paredes con el que publicó «Apology» en Musik Records.</p>
          <div class="artist-links" role="group" aria-label="Redes de Skyser">
            <a href="https://www.instagram.com/skyser.music/" target="_blank" rel="noopener noreferrer">Instagram ↗</a>
            <a href="https://www.beatport.com/artist/skyser/1329684" target="_blank" rel="noopener noreferrer">Beatport ↗</a>
          </div>
        </div>
      </article>
    </div>
  </div>
  <div class="about-team">
    <div><span class="kicker">QUIENES HACEN MUSIK</span><h3>Docentes, productores y artistas en actividad.</h3><p>Un equipo que comparte experiencia real, acompaña cada proceso y conecta la formación con la escena.</p></div>
    <div class="team-roles"><span>Dirección académica</span><span>Docentes especializados</span><span>Artistas invitados</span><span>Comunidad MUSIK</span></div>
  </div>`;
clubHero?.after(aboutSection);

const artistButtons = [...aboutSection.querySelectorAll(".artist-picker button")];
for (const button of artistButtons) {
  button.addEventListener("click", () => {
    for (const option of artistButtons) {
      const selected = option === button;
      option.setAttribute("aria-pressed", String(selected));
      document.getElementById(option.getAttribute("aria-controls")).hidden = !selected;
    }
  });
}

/* Foto oficial de la comunidad, restaurada desde el archivo original de MUSIK. */
const aboutTeam = aboutSection.querySelector(".about-team");
const teamPhoto = document.createElement("figure");
teamPhoto.className = "about-team-photo about-community-photo";
teamPhoto.innerHTML = `<img src="assets/familia-musik-hd.png" alt="Alumnos de la comunidad MUSIK reunidos en la academia" loading="lazy"><figcaption><span>ALUMNOS / COMUNIDAD MUSIK</span><strong>Una comunidad que aprende, practica y crece junta.</strong></figcaption>`;
aboutTeam?.before(teamPhoto);

/* Biblioteca visible para todos y descargable solo por miembros autenticados. */
const appDownloadSection = document.querySelector("#app");
appDownloadSection?.classList.add("app-primary-banner");
document.querySelector(".club-page main")?.prepend(appDownloadSection);
const downloadsSection = document.createElement("section");
downloadsSection.className = "club-downloads section";
downloadsSection.id = "descargas";
downloadsSection.innerHTML = `<div class="section-head"><div><span class="kicker">BIBLIOTECA / CLUB</span><h2>Recursos para<br><em>seguir mezclando.</em></h2></div><p>Tips, tracks y materiales seleccionados por MUSIK. Podés explorar la biblioteca; la descarga está habilitada únicamente para miembros.</p></div><div class="download-filters"><button class="active" data-download-filter="all">Todo</button><button data-download-filter="tip">Tips</button><button data-download-filter="track">Tracks</button><button data-download-filter="material">Materiales</button></div><div class="download-grid" id="club-download-grid"></div>`;
appDownloadSection?.after(downloadsSection);
const defaultDownloads = [
  {
    id: "demo-tip",
    category: "tip",
    title: "Checklist antes de tocar",
    description:
      "Preparación de cabina, niveles, cues y organización para llegar listo a cada set.",
    file_name: "Checklist Musik.pdf",
    external_url: "",
    file_path: "",
    enabled: true,
  },
  {
    id: "demo-track",
    category: "track",
    title: "Warm-up tools · Vol. 01",
    description:
      "Selección de recursos y referencias para trabajar aperturas y construcción de energía.",
    file_name: "Warm-up tools",
    external_url: "",
    file_path: "",
    enabled: true,
  },
];
let downloadFilter = "all";
const clubDownloadGrid = document.querySelector("#club-download-grid");
function renderClubDownloads(items) {
  const visible = items.filter(
    (x) =>
      x.enabled !== false &&
      (downloadFilter === "all" || x.category === downloadFilter),
  );
  clubDownloadGrid.innerHTML = visible.length
    ? visible
        .map(
          (item, index) =>
            `<article class="download-card"><span class="download-index">${String(index + 1).padStart(2, "0")}</span><span class="download-kind">${item.category === "tip" ? "TIP" : item.category === "track" ? "TRACK" : "MATERIAL"}</span><h3>${item.title}</h3><p>${item.description}</p><small>${item.file_name || "Recurso Musik"}</small><button data-member-download="${item.id}">${window.MusikAuth?.user ? "Descargar recurso ↓" : "Solo miembros · Ingresar →"}</button></article>`,
        )
        .join("")
    : "<p>No hay recursos disponibles en esta categoría.</p>";
  clubDownloadGrid
    .querySelectorAll("[data-member-download]")
    .forEach(
      (button) =>
        (button.onclick = () =>
          downloadResource(
            items.find((x) => String(x.id) === button.dataset.memberDownload),
          )),
    );
}
async function loadClubDownloads() {
  let items =
    JSON.parse(localStorage.getItem("musik-downloads") || "null") ||
    defaultDownloads;
  const client = window.MusikAuth?.client;
  if (client) {
    const { data, error } = await client.rpc("get_member_download_catalog");
    if (!error) items = data || [];
  }
  renderClubDownloads(items);
  return items;
}
async function downloadResource(item) {
  if (!window.MusikAuth?.user) {
    memberDialog.showModal();
    showToast("Ingresá como miembro para descargar.");
    return;
  }
  try {
    const { data: allowed, error: accessError } = await window.MusikAuth.client.rpc("has_active_club_access");
    if (accessError || !allowed) {
      showToast("La descarga requiere aprobación de MUSIK Club.");
      return;
    }
    const { data: resource, error: resourceError } = await window.MusikAuth.client
      .from("member_downloads").select("file_path,external_url").eq("id", item.id).single();
    if (resourceError) throw resourceError;
    let url = resource.external_url;
    if (resource.file_path) {
      const { data, error } = await window.MusikAuth.client.storage
        .from("member-downloads")
        .createSignedUrl(resource.file_path, 60);
      if (error) throw error;
      url = data.signedUrl;
    }
    if (!url) {
      showToast("Este recurso es una demostración.");
      return;
    }
    window.open(url, "_blank", "noopener");
    showToast("Descarga autorizada ✓");
  } catch (_error) {
    showToast("No pudimos generar la descarga. Intentá nuevamente.");
  }
}
document.querySelectorAll("[data-download-filter]").forEach(
  (button) =>
    (button.onclick = async () => {
      document
        .querySelectorAll("[data-download-filter]")
        .forEach((x) => x.classList.remove("active"));
      button.classList.add("active");
      downloadFilter = button.dataset.downloadFilter;
      renderClubDownloads(await loadClubDownloads());
    }),
);
loadClubDownloads();
setTimeout(loadClubDownloads, 1200);
