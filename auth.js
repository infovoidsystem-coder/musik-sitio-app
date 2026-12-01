(() => {
  const cfg = window.MUSIK_AUTH_CONFIG || {};
  const configured =
    /^https:\/\/.+\.supabase\.co$/.test(cfg.supabaseUrl || "") &&
    !String(cfg.supabaseAnonKey || "").startsWith("TU_");
  const client =
    configured && window.supabase
      ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
          },
        })
      : null;
  let resolveReady;
  let authReady = false;
  const api = {
    configured,
    client,
    user: null,
    ready: new Promise((resolve) => {
      resolveReady = resolve;
    }),
  };
  const markReady = () => {
    if (authReady) return;
    authReady = true;
    resolveReady(api.user);
  };
  const entry = new URLSearchParams(location.search);
  const adminRequested = !document.body.hasAttribute("data-school-entry") &&
    entry.get("escuela") !== "1" &&
    (entry.get("admin") === "1" || sessionStorage.getItem("musik-admin-login") === "1");
  function paint(user) {
    api.user = user || null;
    document.body.classList.toggle("authenticated", !!user);
    if (user && adminRequested && !location.pathname.endsWith("/admin.html")) {
      sessionStorage.removeItem("musik-admin-login");
      location.replace("admin.html");
      return;
    }
    const box = document.querySelector("#member-session"),
      login = document.querySelector("#google-login"),
      form = document.querySelector("#club-register"),
      help = document.querySelector("#auth-help");
    if (!box) return;
    if (user) {
      const meta = user.user_metadata || {},
        name = meta.full_name || meta.name || user.email.split("@")[0];
      box.hidden = false;
      if (login) login.hidden = true;
      if (form) form.hidden = true;
      document.querySelector("#member-name").textContent = name;
      document.querySelector("#member-email").textContent = user.email;
      document.querySelector("#member-avatar").src =
        meta.avatar_url || meta.picture || "assets/musik-logo-hd.png";
      document
        .querySelectorAll("[data-member]")
        .forEach((b) => {
          const label = b.querySelector("strong") || b.querySelector("span:last-child");
          if (label) label.textContent = "Ingresar al panel";
        });
      help.textContent =
        "Tu sesión está protegida y se mantiene activa en este dispositivo.";
    } else {
      box.hidden = true;
      if (login) login.hidden = false;
      if (form) form.hidden = false;
      help.textContent = configured
        ? "Ingresá con la cuenta asociada a tu membresía."
        : "Falta agregar la URL y la clave pública de Supabase en auth-config.js.";
    }
  }
  api.signInGoogle = async () => {
    if (!client) return false;
    if (adminRequested) sessionStorage.setItem("musik-admin-login", "1");
    const redirectTo = new URL("club.html", location.href).href;
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    if (error) throw error;
    return true;
  };
  api.signInPassword = async (email, password) => {
    if (!client) return false;
    const { data, error } = await client.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
    paint(data.user);
    return data;
  };
  api.signUpPassword = async (name, email, password, { clubRequest = false } = {}) => {
    if (!client) throw new Error("El servicio de acceso no está disponible.");
    const redirectTo = new URL("club.html", location.href).href;
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectTo,
        data: { full_name: name, club_request: clubRequest },
      },
    });
    if (error) throw error;
    paint(data.user);
    return data;
  };
  api.requestClubAdmission = async () => {
    if (!client) throw new Error("El servicio de acceso no está disponible.");
    const { data, error } = await client.rpc("request_club_admission");
    if (error) throw error;
    return data;
  };
  api.sendPasswordReset = async (email) => {
    if (!client) return false;
    const redirectTo = new URL("admin.html?reset=1", location.href).href;
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo,
    });
    if (error) throw error;
    return true;
  };
  api.updatePassword = async (password) => {
    if (!client) return false;
    const { error } = await client.auth.updateUser({ password });
    if (error) throw error;
    return true;
  };
  api.signOut = async () => {
    if (client) await client.auth.signOut();
    paint(null);
  };
  if (client) {
    client.auth
      .getSession()
      .then(({ data }) => paint(data.session?.user))
      .catch(() => paint(null))
      .finally(markReady);
    client.auth.onAuthStateChange((_event, session) => {
      paint(session?.user);
      markReady();
    });
  } else {
    const finishDemoAuth = () => {
      paint(null);
      markReady();
    };
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", finishDemoAuth, { once: true });
    else finishDemoAuth();
  }
  window.MusikAuth = api;
})();
