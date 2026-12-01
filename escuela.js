(() => {
  const auth = window.MusikAuth;
  const entry = document.querySelector("#school-entry");
  const form = document.querySelector("#school-login");
  const submit = form.querySelector("button");
  const feedback = document.querySelector("#school-feedback");

  const showMessage = (message, error = false) => {
    feedback.textContent = message;
    feedback.toggleAttribute("data-error", error);
    feedback.hidden = !message;
  };
  const openForm = () => {
    form.hidden = false;
    entry.setAttribute("aria-expanded", "true");
    form.elements.email.focus();
  };

  async function enter(user) {
    const { allowed } = await window.MusikSchool.getAccess(auth.client, user);
    if (!allowed) {
      showMessage("Esta cuenta necesita un curso habilitado para entrar a la Escuela. Probá con tu correo de alumno o contactá a MUSIK.", true);
      openForm();
      return;
    }
    sessionStorage.removeItem("musik-admin-login");
    location.assign("member.html?escuela=1");
  }

  entry.addEventListener("click", async () => {
    if (!auth?.client) {
      showMessage("El acceso no está disponible. Volvé a intentar en unos minutos.", true);
      return;
    }
    entry.disabled = true;
    try {
      const user = await auth.ready;
      if (!user || !form.hidden) openForm();
      else await enter(user);
    } catch {
      showMessage("No pudimos verificar tu acceso. Volvé a intentar.", true);
    } finally {
      entry.disabled = false;
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!auth?.client) return;
    submit.disabled = true;
    showMessage("Verificando tu cuenta…");
    try {
      const { user } = await auth.signInPassword(form.elements.email.value.trim(), form.elements.password.value);
      if (!user) throw new Error("Missing user");
      form.elements.password.value = "";
      await enter(user);
    } catch (error) {
      showMessage(error.code === "invalid_credentials" || error.message === "Invalid login credentials"
        ? "El email o la contraseña son incorrectos."
        : "No pudimos iniciar sesión o verificar tu curso. Volvé a intentar.", true);
    } finally {
      submit.disabled = false;
    }
  });

  const schoolMessage = sessionStorage.getItem("musik-school-message");
  if (schoolMessage) {
    sessionStorage.removeItem("musik-school-message");
    showMessage(schoolMessage, true);
  }
})();
