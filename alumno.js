(() => {
  const status = document.querySelector("#activation-status");
  const form = document.querySelector("#activation-form");
  const button = form.querySelector("button");
  const params = new URLSearchParams(location.hash.slice(1));
  if (location.hash) history.replaceState(null, "", location.pathname);

  const inform = (message, error = false) => {
    status.textContent = message;
    status.toggleAttribute("data-error", error);
  };

  async function prepare() {
    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    if (params.get("type") !== "invite" || !accessToken || !refreshToken) {
      inform("Abrí el enlace personal que te envió MUSIK. Si ya lo usaste o venció, pedí una nueva invitación.", true);
      return;
    }

    const config = window.MUSIK_AUTH_CONFIG;
    if (!window.supabase || !config?.supabaseUrl || !config?.supabaseAnonKey) {
      inform("El servicio de acceso no está disponible. Volvé a abrir el enlace original más tarde.", true);
      return;
    }

    const createClient = (options) => window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: { detectSessionInUrl: false, ...options },
    });
    const invite = createClient({ persistSession: false, autoRefreshToken: false });
    const { data, error } = await invite.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    const user = data?.user;
    if (error || !user?.email || !user.invited_at) {
      inform("No pudimos validar la invitación. Si venció o ya la usaste, pedí una nueva a MUSIK.", true);
      return;
    }

    const { data: profile, error: profileError } = await invite.from("profiles")
      .select("role").eq("id", user.id).maybeSingle();
    if (profileError || profile?.role !== "student") {
      inform("No encontramos una ficha de alumno asociada a esta invitación. Contactá a MUSIK para revisar tu cuenta.", true);
      return;
    }

    document.querySelector("#activation-email").textContent = user.email;
    inform("Elegí una contraseña para entrar a tu panel personal.");
    form.hidden = false;
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const password = form.elements.password.value;
      button.disabled = true;
      inform("Guardando tu contraseña…");
      let saved = false;
      try {
        const { error: updateError } = await invite.auth.updateUser({ password });
        if (updateError) {
          inform(updateError.code === "weak_password"
            ? "Elegí una contraseña más fuerte e intentá de nuevo."
            : "No pudimos guardar tu contraseña. Si el problema continúa, pedí una nueva invitación.", true);
          return;
        }
        saved = true;
        form.reset();
        form.hidden = true;
        const client = createClient({ persistSession: true });
        const { error: loginError } = await client.auth.signInWithPassword({ email: user.email, password });
        if (loginError) throw loginError;
        sessionStorage.removeItem("musik-admin-login");
        location.replace("member.html?escuela=1");
      } catch {
        inform(saved
          ? "Tu contraseña quedó guardada. Iniciá sesión con ella desde Escuela."
          : "Se interrumpió la conexión. Intentá guardar la contraseña de nuevo.", !saved);
      } finally {
        button.disabled = false;
      }
    });
  }

  prepare().catch(() => inform("Se interrumpió la conexión. Abrí de nuevo el enlace original de tu invitación.", true));
})();
