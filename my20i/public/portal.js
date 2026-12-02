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
  if (!response.ok) throw new Error(result.error || "No pudimos completar la acción.");
  return result;
}

function element(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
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
  const { courses } = await request("roadmap");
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
  const [data, bannerData, clubData] = await Promise.all([
    request("school-admin"), request("banner-admin"), request("club-admin"),
  ]);
  const courses = data.courses.filter(course => Number(course.active)).map(course => [course.id, course.title]);
  document.querySelectorAll("#management select[name=course_id]").forEach(select => fillSelect(select, courses));
  fillSelect(get("assign-group").elements.group_id, data.groups.map(group => [
    group.id, `${data.courses.find(course => course.id === group.course_id)?.title} · ${group.name}`,
  ]));
  fillSelect(get("assign-group").elements.student_id, data.students.map(student => [student.id, student.full_name || student.email]));
  const students = data.students.map(student => [student.id, student.full_name || student.email]);
  for (const id of ["complete-course", "award-reward"]) fillSelect(get(id).elements.user_id, students);
  fillSelect(get("rewards-user"), students);
  banners = bannerData.banners;
  fillSelect(bannerForm.elements.namedItem("id"), banners.map(banner => [banner.id, `${banner.section} · ${banner.title}`]), "Nuevo banner");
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
  get("club-requests").replaceChildren(...clubData.requests.map(item => {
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
  }));
  get("club-reservations").replaceChildren(...clubData.reservations.map(item =>
    element("li", `${item.title} · ${item.full_name || item.email}${item.artist_name ? " (" + item.artist_name + ")" : ""} · ${item.status === "confirmed" ? "Confirmada" : item.status === "cancelled" ? "Cancelada" : item.status}`)));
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
  roadmap.hidden = session.account?.role !== "student";
  club.hidden = roadmap.hidden;
  points.hidden = roadmap.hidden;
  logout.hidden = !session.account;
  get("title").textContent = session.account?.role === "admin" ? "Administración" : session.account ? "Mis cursos" : "Ingresá a MUSIK";
  if (!session.account) {
    admin.hidden = true;
    roadmap.replaceChildren();
    get("groups").replaceChildren();
    return;
  }
  if (admin.hidden) {
    await Promise.all([refreshClub(), request("rewards").then(data => renderPoints(points, data)), refreshRoadmap()]);
  } else {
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
  [canvas.width, canvas.height] = data.get("section") === "home" ? [1600, 500] : [1200, 675];
  const scale = Math.max(canvas.width / picture.width, canvas.height / picture.height);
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
    await refreshAdmin();
    feedback(message);
  });
}
get("rewards-user").addEventListener("change", event => run(null, async () => {
  const userId = event.target.value;
  if (!userId) return get("student-points").replaceChildren();
  renderPoints(get("student-points"), await request("student-rewards", undefined, { user_id: userId }));
}));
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
  for (const field of ["title", "section", "eyebrow", "text", "cta", "url", "color"]) {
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
