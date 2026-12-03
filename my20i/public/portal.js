"use strict";

const get = id => document.getElementById(id);
const login = get("login");
const activation = get("activate");
const admin = get("management");
const roadmap = get("roadmap");
const club = get("club");
const points = get("points");
const bannerForm = get("save-banner");
const logout = get("logout");
let csrf = "";
let banners = [];
let bannerFilter = "all";
let membershipRecords = { plans: [], memberships: [] };
let rewardCatalog = [];
let pointAdjustmentId = "";
const sectionTitles = {
  agenda: "Agenda y reservas", banners: "Banners y promociones", content: "Biblioteca del alumno",
  courses: "Cursos y alumnos", members: "Miembros del Club", rewards: "Puntos y premios",
  billing: "Facturación", downloads: "Descargas", tracks: "Tracks del sello", memberships: "Membresías", messages: "Mensajes",
};
const bannerSections = { hero: "Slider de portada", home: "Notificaciones", news: "Novedades", courses: "Cursos", club: "Club", downloads: "Descargas" };
const studentPages = {
  campus:["campus","roadmap","points"], club:["club"], documents:["student-documents"], tracks:["student-tracks"], messages:["student-messages"],
};

function selectStudentPage(page, enabled) {
  for (const [key, sections] of Object.entries(studentPages)) {
    sections.forEach(id => { get(id).hidden = key !== page || !enabled; });
  }
  for (const button of document.querySelectorAll("[data-student-page]")) {
    const active = button.dataset.studentPage === page;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  }
}
const token = new URLSearchParams(location.hash.slice(1)).get("activar");
if (token) history.replaceState(null, "", location.pathname + location.search);

function feedback(text = "", error = false) {
  get("feedback").textContent = text;
  get("feedback").toggleAttribute("data-error", error);
}

async function request(action, data, params = {}) {
  const url = new URL("escuela-api.php", location.href);
  url.search = new URLSearchParams({ action, ...params });
  const headers = { Accept: "application/json" };
  const options = { credentials: "same-origin", headers, signal: AbortSignal.timeout(15000) };
  if (data !== undefined) {
    options.method = "POST";
    options.body = data instanceof FormData ? data : JSON.stringify(data);
    if (!(data instanceof FormData)) headers["Content-Type"] = "application/json";
    if (csrf) headers["X-MUSIK-CSRF"] = csrf;
  }
  const response = await fetch(url, options);
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error || "No pudimos completar la acción.");
    error.status = response.status;
    throw error;
  }
  return result;
}

function element(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}

function openSection(section) {
  for (const button of document.querySelectorAll("[data-portal-section]")) {
    const active = section === button.dataset.portalSection;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
    get(button.getAttribute("aria-controls")).hidden = !active;
  }
  get("title").textContent = sectionTitles[section];
  feedback();
}

function applyAdminTheme(light) {
  document.body.classList.toggle("theme-light", light);
  const toggle = get("admin-theme");
  toggle.textContent = light ? "☾ Modo oscuro" : "☀ Modo claro";
  toggle.setAttribute("aria-pressed", String(light));
}

function actionButton(label, operation) {
  const button = element("button", label);
  button.type = "button";
  button.onclick = () => run(button, operation);
  return button;
}

function fileLink(label, action, id) {
  const link = element("a", label);
  link.href = `escuela-api.php?action=${action}&id=${encodeURIComponent(id)}`;
  return link;
}

function renderDocuments(documents, isAdmin) {
  for (const [kind, name] of [["invoice", "invoices"], ["download", "downloads"]]) {
    const rows = documents.filter(item => item.kind === kind).map(item => {
      const detail = isAdmin && item.kind === "invoice" ? (item.email || "Solo administración") : item.file_name;
      const row = summaryRow(item.title, detail);
      const controls = element("div");
      controls.className = "portal-row-actions";
      controls.append(fileLink("Descargar", "document", item.id));
      if (isAdmin && (kind === "download" || item.email)) {
        const visible = Boolean(Number(item.visible));
        controls.append(actionButton(visible ? "Ocultar" : "Habilitar", async () => {
          await request("document-visibility", {id:item.id, visible:!visible});
          await refreshAdmin();
        }));
      }
      row.append(controls);
      return row;
    });
    renderList(get(`${isAdmin ? "admin" : "student"}-${name}`), rows, kind === "invoice" ? "Todavía no hay facturas adjuntas." : "Todavía no hay archivos disponibles.");
  }
}

function renderTracks(host, tracks, isAdmin = false) {
  renderList(host, tracks.map(item => {
    const status = {pending:"Pendiente",approved:"Aprobado",rejected:"Rechazado"}[item.status];
    const published = Boolean(Number(item.published));
    const row = summaryRow(item.title, [item.artist,item.genre,published ? "Publicado" : status].filter(Boolean).join(" · "));
    if (item.description) row.firstChild.append(element("p", item.description));
    const controls = element("div");
    controls.className = "portal-row-actions";
    if (Number(item.has_file)) {
      const audio = element("audio");
      audio.src = fileLink("Audio", "track-audio", item.id).href;
      audio.controls = true;
      audio.preload = "none";
      controls.append(audio);
    } else if (item.audio_url?.startsWith("https://")) {
      const link = element("a", "Escuchar ↗");
      link.href = item.audio_url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      controls.append(link);
    }
    if (isAdmin) {
      const review = (newStatus, publish) => async () => {
        await request("review-track", {id:item.id,status:newStatus,published:publish});
        await refreshAdmin();
      };
      if (item.status !== "approved") controls.append(actionButton("Aprobar", review("approved", false)));
      if (item.status !== "rejected") controls.append(actionButton("Rechazar", review("rejected", false)));
      if (item.status === "approved") controls.append(actionButton(published ? "Retirar" : "Publicar", review("approved", !published)));
    }
    row.append(controls);
    return row;
  }), "Todavía no hay tracks para mostrar.");
}

function renderMemberships(data, students) {
  membershipRecords = data;
  const plan = get("save-plan");
  const member = get("save-membership");
  fillSelect(plan.elements.namedItem("id"), data.plans.map(item => [item.id,item.name]), "Plan nuevo");
  fillSelect(member.elements.namedItem("id"), data.memberships.map(item => [item.id,`${item.full_name || item.email} · ${item.name}`]), "Asignación nueva");
  fillSelect(member.elements.user_id, students);
  fillSelect(member.elements.plan_id, data.plans.map(item => [item.id,item.name]));
  renderList(get("membership-list"), data.memberships.map(item => {
    const status = {active:"Activa",pending:"Pendiente",paused:"Pausada",cancelled:"Cancelada",expired:"Vencida"};
    const ended = item.ends_at && new Date(item.ends_at.replace(" ", "T") + "Z") <= new Date();
    return summaryRow(item.full_name || item.email, `${item.name} · ${ended && item.status === "active" ? "Vencida" : status[item.status]}${item.payment_verified_at ? " · Pago confirmado" : " · Pago pendiente"}`);
  }), "Todavía no hay membresías asignadas.");
}

function renderMessages(host, messages, isAdmin = false) {
  renderList(host, messages.map(item => {
    const row = summaryRow(item.title, isAdmin ? (item.email || "Mensaje general") : "");
    row.firstChild.append(element("p", item.body));
    return row;
  }), "Todavía no hay mensajes.");
}

function renderList(host, items, empty) {
  host.replaceChildren(...(items.length ? items : [element("p", empty)]));
}

function summaryRow(title, detail) {
  const row = element("div");
  row.className = "portal-row";
  const copy = element("div");
  copy.append(element("h3", title), element("p", detail));
  row.append(copy);
  return row;
}

function renderBannerList() {
  get("add-banner").hidden = bannerFilter === "hero";
  const list = banners.filter(item => bannerFilter === "all" || item.section === bannerFilter);
  renderList(get("portal-banners"), list.map(item => {
    const section = item.section === "hero" ? `Portada · Banner ${item.sort_order} de 3` : bannerSections[item.section];
    const row = summaryRow(item.title, `${section} · ${Number(item.enabled) ? "Publicado" : "Pausado"}`);
    const edit = element("button", "Editar");
    edit.type = "button";
    edit.onclick = () => {
      const input = bannerForm.elements.namedItem("id");
      input.value = item.id;
      input.dispatchEvent(new Event("change"));
      get("banner-dialog").showModal();
    };
    row.append(edit);
    return row;
  }), "No hay banners en esta sección.");
}

function fillSelect(select, options, placeholder = "Elegí una opción") {
  const current = select.value;
  select.replaceChildren(new Option(placeholder, ""), ...options.map(([id, name]) => new Option(name, id)));
  if (options.some(([id]) => String(id) === current)) select.value = current;
}

function renderMaterial(material) {
  const item = element("li");
  const text = material.lesson_number ? `Clase ${material.lesson_number} · ${material.title}` : material.title;
  const url = material.has_file
    ? `escuela-api.php?action=material&id=${encodeURIComponent(material.id)}`
    : material.url;
  if (url) {
    const link = element("a", text);
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    item.append(link);
  } else {
    item.textContent = text;
  }
  if (material.description) item.append(element("p", material.description));
  return item;
}

async function refreshRoadmap() {
  let courses;
  try { ({ courses } = await request("roadmap")); } catch (error) {
    if (error.status !== 403) throw error;
    roadmap.replaceChildren(element("p", "Todavía no tenés cursos habilitados."));
    return;
  }
  roadmap.replaceChildren(...courses.map(course => {
    const card = element("article");
    card.append(element("h2", course.title));
    if (course.group_name) {
      card.append(element("p", `${course.group_name} · ${course.released_classes} de ${course.class_count} clases liberadas`));
      const classes = element("ol");
      for (let lesson = 1; lesson <= course.class_count; lesson++) {
        classes.append(element("li", lesson <= course.released_classes ? "Disponible" : "Pendiente"));
      }
      card.append(classes);
    }
    if (course.materials.length) {
      const materials = element("ul");
      materials.append(...course.materials.map(renderMaterial));
      card.append(element("h3", "Materiales publicados"), materials);
    }
    return card;
  }));
}

async function refreshAdmin() {
  const [data, bannerData, clubData, docs, tracks, memberships, messages, rewards] = await Promise.all([
    request("school-admin"), request("banner-admin"), request("club-admin"),
    request("documents"), request("tracks"), request("membership-admin"), request("messages"), request("reward-admin"),
  ]);
  const courses = data.courses.filter(course => Number(course.active)).map(course => [course.id, course.title]);
  document.querySelectorAll("#management select[name=course_id]").forEach(select => fillSelect(select, courses));
  fillSelect(get("assign-group").elements.group_id, data.groups.map(group => [
    group.id, `${data.courses.find(course => course.id === group.course_id)?.title} · ${group.name}`,
  ]));
  fillSelect(get("assign-group").elements.student_id, data.students.map(student => [student.id, student.full_name || student.email]));
  const students = data.students.map(student => [student.id, student.full_name || student.email]);
  fillSelect(get("upload-invoice").elements.user_id, students, "Solo administración");
  renderDocuments(docs.documents, true);
  renderTracks(get("admin-tracks"), tracks.tracks, true);
  renderMemberships(memberships, students);
  renderMessages(get("admin-message-list"), messages.messages, true);
  rewardCatalog = rewards.rewards;
  fillSelect(get("save-reward").elements.namedItem("id"), rewardCatalog.map(item => [item.id,item.title]), "Premio nuevo");
  fillSelect(get("send-message").elements.user_id, students, "Todos los alumnos");
  for (const id of ["complete-course", "award-reward", "adjust-points"]) fillSelect(get(id).elements.user_id, students);
  fillSelect(get("save-profile").elements.user_id, students);
  fillSelect(get("save-campus").elements.user_id, students);
  fillSelect(get("renew-student-activation").elements.user_id, data.students
    .filter(student => !student.activated_at).map(student => [student.id, student.full_name || student.email]));
  fillSelect(get("rewards-user"), students);
  banners = bannerData.banners;
  fillSelect(bannerForm.elements.namedItem("id"), banners.map(banner => [banner.id, `${bannerSections[banner.section]} · ${banner.title}`]), "Nuevo banner");
  renderBannerList();
  renderList(get("portal-materials"), data.materials.map(item => summaryRow(item.title,
    [item.course, item.lesson_number ? `Clase ${item.lesson_number}` : "Material general",
      Number(item.published) ? "Publicado" : "Borrador"].filter(Boolean).join(" · "))), "Todavía no hay materiales publicados.");
  const events = clubData.events;
  const activeEvents = events.filter(event => Number(event.active));
  get("portal-events-count").textContent = activeEvents.length;
  get("portal-bookings-count").textContent = events.reduce((sum, event) => sum + Number(event.booked), 0);
  get("portal-spots-count").textContent = activeEvents.reduce((sum, event) => sum + Math.max(0, Number(event.capacity) - Number(event.booked)), 0);
  const eventFormat = new Intl.DateTimeFormat("es-AR", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Argentina/Buenos_Aires" });
  renderList(get("portal-events"), events.map(event => {
    const date = eventFormat.format(new Date(event.starts_at.replace(" ", "T") + "Z"));
    const active = Boolean(Number(event.active));
    const row = summaryRow(event.title, `${date} · ${event.location || "MUSIK"} · ${event.booked}/${event.capacity} reservas${active ? "" : " · Pausada"}`);
    row.append(actionButton(active ? "Pausar" : "Publicar", async () => {
      await request("event-visibility", {id:event.id,active:!active});
      await refreshAdmin();
      feedback(active ? "Actividad pausada." : "Actividad publicada.");
    }));
    return row;
  }), "Todavía no hay actividades próximas.");
  get("groups").replaceChildren(...data.groups.map(group => {
    const card = element("article");
    const course = data.courses.find(item => item.id === group.course_id);
    const count = Number(group.released_classes);
    const button = element("button", "Liberar próxima clase");
    button.disabled = count >= Number(group.class_count);
    button.addEventListener("click", () => run(button, async () => {
      await request("release-class", { group_id: group.id, released_classes: count });
      await refreshAdmin();
      feedback("Clase liberada para este grupo.");
    }));
    card.append(element("h3", `${course?.title} · ${group.name}`), element("p", `${count} de ${group.class_count} liberadas`), button);
    return card;
  }));
  renderList(get("club-requests"), clubData.requests.map(item => {
    const row = element("div");
    row.append(element("p", `${item.full_name || item.email} · ${admissionLabel(item.club_admission)}`));
    for (const [admission, label] of [["approved", "Aprobar"], ["denied", "Denegar"]]) {
      if (item.club_admission === admission) continue;
      const button = element("button", label);
      button.addEventListener("click", () => run(button, async () => {
        await request("club-decision", { user_id: item.id, admission });
        await refreshAdmin();
      }));
      row.append(button);
    }
    return row;
  }), "Todavía no hay solicitudes.");
  const reservations = clubData.reservations.map(item =>
    element("li", `${item.title} · ${item.full_name || item.email}${item.artist_name ? " (" + item.artist_name + ")" : ""} · ${item.status === "confirmed" ? "Confirmada" : item.status === "cancelled" ? "Cancelada" : item.status}`));
  get("club-reservations").replaceChildren(...(reservations.length ? reservations : [element("li", "Todavía no hay reservas registradas.")]));
}

function admissionLabel(state) {
  return { approved: "Aprobado", pending: "Solicitud pendiente", denied: "Solicitud denegada", none: "Sin solicitud" }[state];
}

async function refreshClub() {
  const data = await request("club");
  club.replaceChildren(element("h2", "Musik Club"));
  if (!data.allowed) {
    club.append(element("p", data.admission === "approved" ? "Tu acceso al Club no está vigente." : admissionLabel(data.admission)));
    if (data.admission === "none") {
      const button = element("button", "Solicitar acceso al Club");
      button.addEventListener("click", () => run(button, async () => {
        await request("club-request", {});
        await refreshClub();
      }));
      club.append(button);
    }
    return;
  }
  const formatter = new Intl.DateTimeFormat("es-AR", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Argentina/Buenos_Aires" });
  for (const plan of data.plans || []) {
    const benefits = element("article");
    benefits.append(element("h3", plan.name), element("p", plan.description || ""));
    club.append(benefits);
  }
  if (!data.events.length) club.append(element("p", "Todavía no hay actividades próximas."));
  for (const event of data.events) {
    const card = element("article");
    const reserved = Boolean(Number(event.reserved));
    const date = new Date(event.starts_at.replace(" ", "T") + "Z");
    const button = element("button", reserved ? "Cancelar reserva" : "Reservar lugar");
    button.disabled = !reserved && Number(event.remaining) <= 0;
    button.addEventListener("click", () => run(button, async () => {
      await request(reserved ? "cancel-event" : "reserve-event", { event_id: event.id });
      await refreshClub();
      feedback(reserved ? "Reserva cancelada." : "Reserva confirmada.");
    }));
    card.append(element("h3", event.title), element("p", `${formatter.format(date)} · ${event.location || "Musik"}`),
      element("p", `${event.remaining} lugares disponibles`), button);
    club.append(card);
  }
}

function renderPoints(section, data) {
  const movements = element("ul");
  movements.append(...data.movements.map(item => element("li", `${item.points > 0 ? "+" : ""}${item.points} · ${item.reason}`)));
  const rewards = element("ul");
  rewards.append(...data.rewards.map(item => element("li", `${item.title} · ${item.status && item.status !== "cancelled" ? "Desbloqueado" : item.points_required + " puntos"}`)));
  const pending = element("ul");
  pending.append(...data.pending.map(title => element("li", title)));
  section.replaceChildren(element("h2", `${data.points} puntos`), element("h3", "Movimientos"), movements,
    element("h3", "Premios"), rewards, element("h3", "Cursos que faltan"), pending);
}

async function paint(session) {
  csrf = session.csrf || "";
  login.hidden = !!session.account;
  activation.hidden = true;
  admin.hidden = session.account?.role !== "admin";
  const adminMode = !admin.hidden;
  document.body.classList.toggle("admin-page", adminMode);
  get("admin-styles").media = adminMode ? "all" : "not all";
  for (const id of ["admin-sidebar", "admin-kicker", "admin-preview"]) get(id).hidden = !adminMode;
  const studentMode = session.account?.role === "student";
  get("student-nav").hidden = !studentMode;
  const area = new URLSearchParams(location.search).get("area");
  selectStudentPage(Object.hasOwn(studentPages, area) ? area : "campus", studentMode);
  const publicTracks = get("public-tracks");
  publicTracks.hidden = true;
  if (!adminMode) request("tracks-public").then(({ tracks }) => {
    if (!document.body.classList.contains("admin-page") && tracks.length) {
      renderTracks(get("public-track-list"), tracks);
      publicTracks.hidden = false;
    }
  }).catch(() => {});
  logout.hidden = !session.account;
  get("title").textContent = session.account?.role === "admin" ? "Administración" : session.account ? "Mis cursos" : "Ingresá a MUSIK";
  if (!session.account) {
    admin.hidden = true;
    roadmap.replaceChildren();
    get("groups").replaceChildren();
    return;
  }
  if (admin.hidden) {
    await Promise.all([refreshClub(), request("rewards").then(data => renderPoints(points, data)), refreshRoadmap(),
      request("campus").then(data => {
        get("campus-hours").textContent = `${new Intl.NumberFormat("es-AR").format(data.practice_hours)} horas de práctica registradas`;
        const benefits = (data.benefits || "").split("\n").map(line => line.trim()).filter(Boolean);
        get("campus-benefits").replaceChildren(...benefits.map(line => element("li",line)));
      }),
      request("documents").then(data => renderDocuments(data.documents, false)),
      request("tracks").then(data => renderTracks(get("student-track-list"), data.tracks)),
      request("messages").then(data => renderMessages(get("student-message-list"), data.messages))]);
  } else {
    openSection("agenda");
    await refreshAdmin();
  }
}

async function run(button, action) {
  const wasDisabled = button?.disabled;
  if (button) button.disabled = true;
  feedback();
  try {
    await action();
  } catch (error) {
    feedback(error.message || "Volvé a intentar.", true);
  } finally {
    if (button) button.disabled = wasDisabled;
  }
}

function handle(form, action) {
  form.addEventListener("submit", event => {
    event.preventDefault();
    run(event.submitter, () => action(new FormData(form)));
  });
}

async function prepareBannerImage(data) {
  const file = data.get("file");
  if (!file?.size) return;
  if (file.size > 8 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Elegí una imagen JPG, PNG o WEBP de hasta 8 MB.");
  }
  const picture = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const section = data.get("section");
  [canvas.width, canvas.height] = section === "hero" ? [1200, 900] : section === "home" ? [1600, 500] : [1200, 675];
  const fit = section === "hero" ? Math.min : Math.max;
  const scale = fit(canvas.width / picture.width, canvas.height / picture.height);
  canvas.getContext("2d").drawImage(picture, (canvas.width - picture.width * scale) / 2,
    (canvas.height - picture.height * scale) / 2, picture.width * scale, picture.height * scale);
  picture.close();
  const output = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", .82));
  if (!output) throw new Error("No pudimos ajustar la imagen.");
  data.set("file", output, "banner.webp");
}

handle(login, async data => {
  const session = await request("login", Object.fromEntries(data));
  login.reset();
  await paint(session);
});
handle(activation, async data => {
  await request("activate", { token, password: data.get("password") });
  activation.reset();
  await paint({ account: null });
  feedback("Cuenta activada. Ya podés iniciar sesión.");
});
for (const button of document.querySelectorAll("[data-portal-section]")) {
  button.onclick = () => {
    openSection(button.dataset.portalSection);
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  };
}
for (const button of document.querySelectorAll("[data-student-page]")) {
  button.onclick = () => {
    selectStudentPage(button.dataset.studentPage, !get("student-nav").hidden);
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  };
}
get("admin-theme").onclick = () => {
  const light = !document.body.classList.contains("theme-light");
  applyAdminTheme(light);
  localStorage.setItem("musik-my20i-admin-theme", light ? "light" : "dark");
};
applyAdminTheme(localStorage.getItem("musik-my20i-admin-theme") === "light");
handle(get("send-message"), async data => {
  await request("send-message", Object.fromEntries(data));
  get("send-message").reset();
  await refreshAdmin();
  feedback("Mensaje publicado en el portal.");
});
const rewardForm = get("save-reward");
rewardForm.elements.namedItem("id").onchange = event => {
  const selected = event.target.value;
  rewardForm.reset();
  event.target.value = selected;
  const item = rewardCatalog.find(reward => reward.id === selected);
  if (!item) return;
  for (const key of ["title","description","points_required","auto_unlock","active"]) {
    const input = rewardForm.elements.namedItem(key);
    if (input.type === "checkbox") input.checked = Boolean(Number(item[key]));
    else input.value = item[key] ?? "";
  }
};
handle(rewardForm, async data => {
  await request("save-reward", Object.fromEntries(data));
  rewardForm.reset();
  await refreshAdmin();
  feedback("Premio guardado.");
});
get("adjust-points").oninput = () => { pointAdjustmentId = ""; };
handle(get("adjust-points"), async data => {
  pointAdjustmentId ||= crypto.randomUUID();
  const user = data.get("user_id");
  const updated = await request("adjust-points", {...Object.fromEntries(data),event_id:pointAdjustmentId});
  pointAdjustmentId = "";
  get("adjust-points").reset();
  get("rewards-user").value = user;
  renderPoints(get("student-points"), updated);
  feedback("Puntaje actualizado.");
});
for (const id of ["upload-invoice", "upload-download"]) {
  const form = get(id);
  handle(form, async data => {
    await request("upload-document", data);
    form.reset();
    form.closest("dialog").close();
    await refreshAdmin();
    feedback(id === "upload-invoice" ? "Factura adjuntada." : "Archivo publicado.");
  });
}
handle(get("submit-track"), async data => {
  await request("submit-track", data);
  get("submit-track").reset();
  const { tracks } = await request("tracks");
  renderTracks(get("student-track-list"), tracks);
  feedback("Track enviado para revisión.");
});
for (const [id, list, keys] of [
  ["save-plan", "plans", ["name", "price_ars", "description", "active"]],
  ["save-membership", "memberships", ["user_id", "plan_id", "status", "ends_on", "payment_verified_at"]],
]) {
  const form = get(id);
  const input = form.elements.namedItem("id");
  input.onchange = () => {
    const selected = input.value;
    const record = membershipRecords[list].find(item => item.id === selected);
    form.reset();
    input.value = selected;
    if (!record) return;
    for (const key of keys) {
      const field = form.elements.namedItem(key);
      if (field.type === "checkbox") field.checked = key === "payment_verified_at" ? !!record[key] : Boolean(Number(record[key]));
      else if (key === "ends_on") {
        field.value = record.ends_at ? new Intl.DateTimeFormat("sv-SE", {
          year:"numeric", month:"2-digit", day:"2-digit", timeZone:"America/Argentina/Buenos_Aires",
        }).format(new Date(record.ends_at.replace(" ", "T") + "Z")) : "";
      } else field.value = record[key] ?? "";
    }
  };
  handle(form, async data => {
    await request(id, Object.fromEntries(data));
    form.reset();
    await refreshAdmin();
    feedback(id === "save-plan" ? "Plan guardado." : "Membresía guardada.");
  });
}
for (const button of document.querySelectorAll("[data-open-dialog]")) {
  button.onclick = () => {
    if (button.id === "add-banner") bannerForm.reset();
    get(button.dataset.openDialog).showModal();
  };
}
for (const button of document.querySelectorAll("[data-close-dialog]")) {
  button.onclick = () => button.closest("dialog").close();
}
for (const filter of document.querySelectorAll("[data-banner-filter]")) {
  filter.onclick = () => {
    bannerFilter = filter.dataset.bannerFilter;
    for (const button of document.querySelectorAll("[data-banner-filter]")) {
      button.classList.toggle("active", button === filter);
      button.setAttribute("aria-pressed", String(button === filter));
    }
    renderBannerList();
  };
}
logout.addEventListener("click", () => run(logout, async () => {
  await request("logout", {});
  location.replace(location.pathname + location.search);
}));
for (const [id, message] of [
  ["create-group", "Grupo creado."],
  ["assign-group", "Alumno asignado."],
  ["publish-material", "Material guardado. Los alumnos lo ven cuando su grupo llega a esa clase."],
  ["save-banner", "Banner guardado."],
  ["create-event", "Actividad creada."],
  ["complete-course", "Finalización registrada."],
  ["award-reward", "Premio asignado."],
]) {
  const form = get(id);
  handle(form, async data => {
    if (id === "save-banner") await prepareBannerImage(data);
    await request(id, data.has("file") ? data : Object.fromEntries(data));
    form.reset();
    form.closest("dialog")?.close();
    await refreshAdmin();
    feedback(message);
  });
}
get("rewards-user").addEventListener("change", event => run(null, async () => {
  const userId = event.target.value;
  if (!userId) return get("student-points").replaceChildren();
  renderPoints(get("student-points"), await request("student-rewards", undefined, { user_id: userId }));
}));
const profileForm = get("save-profile");
const profileFields = get("profile-fields");
profileForm.elements.user_id.addEventListener("change", event => run(null, async () => {
  const userId = event.target.value;
  profileFields.disabled = true;
  profileForm.reset();
  event.target.value = userId;
  if (!userId) return;
  const profile = await request("student-profile", undefined, {user_id:userId});
  if (event.target.value !== userId) return;
  for (const input of profileFields.elements) {
    if (!input.name) continue;
    if (input.type === "checkbox") input.checked = Boolean(Number(profile[input.name]));
    else input.value = profile[input.name] || "";
  }
  profileFields.disabled = false;
}));
handle(profileForm, async data => {
  await request("save-profile", Object.fromEntries(data));
  await refreshAdmin();
  feedback("Ficha actualizada.");
});
const campusForm = get("save-campus");
const campusFields = get("campus-fields");
campusForm.elements.user_id.onchange = event => run(null, async () => {
  const userId = event.target.value;
  campusFields.disabled = true;
  campusForm.reset();
  event.target.value = userId;
  if (!userId) return;
  const { practice_hours, benefits } = await request("campus-admin", undefined, {user_id:userId});
  if (event.target.value !== userId) return;
  campusForm.elements.practice_hours.value = practice_hours;
  campusForm.elements.benefits.value = benefits || "";
  campusFields.disabled = false;
});
handle(campusForm, async data => {
  await request("save-campus", Object.fromEntries(data));
  feedback("Horas y beneficios guardados.");
});
for (const id of ["create-student", "renew-student-activation"]) {
  const form = get(id);
  handle(form, async data => {
    get("activation-link").hidden = true;
    get("activation-url").value = "";
    const { activation_url: url } = await request(id, Object.fromEntries(data));
    get("activation-url").value = url;
    get("activation-link").hidden = false;
    get("activation-url").select();
    form.reset();
    await refreshAdmin();
    feedback(id === "create-student" ? "Cuenta creada en My20i." : "Nuevo enlace de activación generado.");
  });
}
get("award-reward").elements.user_id.addEventListener("change", event => run(null, async () => {
  const userId = event.target.value;
  const data = userId ? await request("student-rewards", undefined, { user_id: userId }) : { rewards: [] };
  fillSelect(get("award-reward").elements.reward_id, data.rewards.map(item => [item.id, item.title]));
}));
bannerForm.elements.namedItem("id").addEventListener("change", event => {
  const banner = banners.find(item => String(item.id) === event.target.value);
  const id = event.target.value;
  bannerForm.reset();
  event.target.value = id;
  if (!banner) return;
  for (const field of ["title", "section", "eyebrow", "text", "meta", "cta", "url", "color"]) {
    bannerForm.elements.namedItem(field).value = banner[field] || "";
  }
  bannerForm.elements.enabled.checked = Boolean(Number(banner.enabled));
});

if (token) {
  activation.hidden = false;
  get("title").textContent = "Activá tu cuenta";
} else {
  run(null, async () => paint(await request("session")));
}
