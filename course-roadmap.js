window.MusikRoadmap = {
  render(courses, selection, onSelect) {
    if (!courses.some(course => course.group)) return;
    let roadmap = document.querySelector("#mis-cursos");
    if (!roadmap) {
      roadmap = document.createElement("section");
      roadmap.id = "mis-cursos";
      roadmap.className = "school-roadmap";
      roadmap.setAttribute("aria-label", "Recorrido de mis cursos");
      document.querySelector("#contenidos").before(roadmap);
    }

    const header = document.createElement("h2");
    header.textContent = "Recorrido de mis cursos";
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "roadmap-clear";
    clear.textContent = "Ver material de todos mis cursos";
    const setSelection = lesson => {
      for (const button of roadmap.querySelectorAll("[data-class-course]")) {
        button.setAttribute("aria-pressed", String(
          button.dataset.classCourse === lesson?.courseId && Number(button.dataset.classNumber) === lesson?.number,
        ));
      }
      onSelect(lesson);
    };
    clear.onclick = () => setSelection(null);
    roadmap.replaceChildren(header, clear);

    for (const course of courses) {
      const group = course.group;
      const article = document.createElement("article");
      const title = document.createElement("h3");
      title.textContent = course.courses?.title || "Curso MUSIK";
      const details = document.createElement("p");
      details.textContent = group
        ? `${group.name} · ${group.released_classes} de ${group.class_count} clases disponibles`
        : "El material disponible aparece en tu biblioteca.";
      article.append(title, details);
      if (group) {
        const classes = document.createElement("ol");
        for (let number = 1; number <= group.class_count; number++) {
          const item = document.createElement("li");
          const available = number <= group.released_classes;
          const label = document.createElement(available ? "button" : "span");
          label.textContent = available ? `Clase ${number}` : `Clase ${number} · Pendiente`;
          if (available) {
            label.type = "button";
            label.dataset.classCourse = course.course_id;
            label.dataset.classNumber = number;
            label.setAttribute("aria-pressed", String(selection?.courseId === course.course_id && selection.number === number));
            label.onclick = () => setSelection({ courseId: course.course_id, number });
          }
          item.append(label);
          classes.append(item);
        }
        article.append(classes);
      }
      roadmap.append(article);
    }
  },
};
