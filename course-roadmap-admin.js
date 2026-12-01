(() => {
  const groupsView = document.querySelector('[data-admin-view="course-groups"]');
  if (!groupsView) return;
  const panel = document.createElement("section");
  panel.className = "admin-card roadmap-admin";
  panel.innerHTML = `
    <h2>Grupos y clases</h2>
    <p>Cada grupo avanza por separado. El material numerado se abre cuando liberás esa clase para el grupo.</p>
    <form id="roadmap-create">
      <label>Curso<select name="course" required></select></label>
      <label>Nombre del grupo<input name="groupName" placeholder="Ej. Martes 19 h" maxlength="100" required></label>
      <label>Cantidad de clases<input name="classCount" type="number" min="1" max="300" value="12" required></label>
      <button class="btn primary" type="submit">Crear grupo</button>
    </form>
    <form id="roadmap-assign">
      <label>Grupo<select name="group" required></select></label>
      <label>Alumno<select name="student" required></select></label>
      <button class="btn primary" type="submit">Asignar al grupo</button>
    </form>
    <p role="status"></p>
    <div class="roadmap-groups"></div>`;
  groupsView.prepend(panel);
  const styles = document.createElement("link");
  styles.rel = "stylesheet";
  styles.href = "course-roadmap.css?v=1";
  document.head.append(styles);

  const create = panel.querySelector("#roadmap-create");
  const assign = panel.querySelector("#roadmap-assign");
  const status = panel.querySelector('[role="status"]');
  const list = panel.querySelector(".roadmap-groups");
  const client = () => window.MusikAuth?.client;
  const feedback = message => { status.textContent = message; };

  const setOptions = (select, prompt, rows) => {
    const selected = select.value;
    select.replaceChildren(new Option(prompt, ""), ...rows.map(row => new Option(row.label, row.id)));
    if ([...select.options].some(option => option.value === selected)) select.value = selected;
  };

  async function load() {
    if (!client()) return feedback("Conectá Supabase para gestionar grupos y clases.");
    const db = client();
    const [courseResult, groupResult, studentResult, enrollmentResult] = await Promise.all([
      db.from("courses").select("id,title").eq("active", true).order("title"),
      db.from("course_groups").select("id,course_id,name,class_count,released_classes").order("created_at", { ascending: false }),
      db.from("profiles").select("id,full_name,email").eq("role", "student").order("full_name"),
      db.from("enrollments").select("group_id,user_id").not("group_id", "is", null).in("status", ["active", "completed"]),
    ]);
    if ([courseResult, groupResult, studentResult, enrollmentResult].some(result => result.error)) {
      feedback("No pudimos cargar los grupos y clases. Verificá que la actualización de Supabase esté aplicada.");
      return;
    }
    const courses = new Map(courseResult.data.map(course => [course.id, course.title]));
    const students = new Map(studentResult.data.map(student => [student.id, student.full_name || student.email]));
    const groups = groupResult.data;
    const courseName = group => courses.get(group.course_id) || "Curso pausado";
    setOptions(create.elements.course, "Elegí el curso", courseResult.data.map(course => ({ id: course.id, label: course.title })));
    setOptions(assign.elements.group, "Elegí el grupo", groups.map(group => ({ id: group.id, label: `${courseName(group)} · ${group.name}` })));
    setOptions(assign.elements.student, "Elegí el alumno", studentResult.data.map(student => ({
      id: student.id, label: student.full_name ? `${student.full_name} · ${student.email}` : student.email,
    })));
    list.replaceChildren();
    for (const group of groups) {
      const next = group.released_classes + 1;
      const finished = next > group.class_count;
      const assigned = enrollmentResult.data.filter(row => row.group_id === group.id);
      const card = document.createElement("article");
      card.className = "roadmap-group";
      card.innerHTML = '<h3></h3><p class="roadmap-progress"></p><p class="roadmap-students"></p><div class="roadmap-actions"></div>';
      card.querySelector("h3").textContent = `${courseName(group)} · ${group.name}`;
      card.querySelector(".roadmap-progress").textContent = `${group.released_classes} de ${group.class_count} clases liberadas`;
      card.querySelector(".roadmap-students").textContent = assigned.map(row => students.get(row.user_id)).filter(Boolean).join(" · ") || "Sin alumnos asignados.";
      const actions = card.querySelector(".roadmap-actions");
      if (!finished) {
        const material = document.createElement("button");
        material.type = "button";
        material.className = "preview-link";
        material.textContent = `Subir material de la clase ${next}`;
        material.disabled = !courses.has(group.course_id);
        material.onclick = async () => {
          await document.querySelector("#new-content").onclick();
          const form = document.querySelector("#content-form");
          form.elements.access_scope.value = "course";
          form.elements.access_scope.dispatchEvent(new Event("change"));
          form.elements.course_id.value = group.course_id;
          form.elements.lesson_number.value = next;
        };
        const release = document.createElement("button");
        release.type = "button";
        release.className = "btn primary";
        release.textContent = `Liberar clase ${next}`;
        release.onclick = async () => {
          release.disabled = true;
          try {
            const { data, error } = await db.from("course_groups").update({ released_classes: next })
              .eq("id", group.id).eq("released_classes", group.released_classes).select("id").maybeSingle();
            if (error) throw error;
            feedback(data ? `Clase ${next} liberada en ${group.name}.` : "El grupo cambió. Revisá el avance actualizado.");
            await load();
          } catch { feedback("No pudimos liberar la clase."); }
          finally { release.disabled = false; }
        };
        actions.append(material, release);
      }
      list.append(card);
    }
    if (!groups.length) list.textContent = "Todavía no hay grupos.";
  }

  function runForm(form, action, success) {
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (!client()) return feedback("Conectá Supabase primero.");
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        const { error } = await action(client(), new FormData(form));
        if (error) throw error;
        form.reset();
        feedback(success);
        await load();
        loadCourseGroups();
      } catch (error) {
        feedback(error.code === "23505" ? "Ya existe un grupo con ese nombre para este curso." : "No pudimos guardar el cambio. Volvé a intentar.");
      } finally { button.disabled = false; }
    });
  }

  runForm(create, (db, fields) => db.from("course_groups").insert({
    course_id: fields.get("course"),
    name: fields.get("groupName").trim(),
    class_count: Number(fields.get("classCount")),
  }), "Grupo creado. Ya podés asignarle alumnos.");
  runForm(assign, (db, fields) => db.rpc("assign_student_to_course_group", {
    student_id: fields.get("student"),
    target_group: fields.get("group"),
  }), "Alumno asignado al grupo.");
  document.querySelector('[data-admin-tab="course-groups"]').addEventListener("click", () => {
    load().catch(() => feedback("No pudimos cargar los grupos."));
  });
})();
