import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers: cors });
  if (request.method !== "POST") return reply({ error: "Método no permitido." }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: request.headers.get("Authorization") ?? "" } },
    });
    const { data: { user } } = await caller.auth.getUser();
    if (!user) return reply({ error: "Iniciá sesión como administrador." }, 401);
    const { data: profile, error: profileError } = await caller
      .from("profiles").select("role").eq("id", user.id).single();
    if (profileError || profile?.role !== "admin") {
      return reply({ error: "Solo administración puede invitar alumnos." }, 403);
    }

    const body = await request.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const name = String(body.name ?? "").trim();
    const artist = String(body.artist_name ?? "").trim();
    const documentNumber = String(body.document_number ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const address = String(body.address ?? "").trim();
    const birthDate = String(body.birth_date ?? "").trim();
    const emergencyContact = String(body.emergency_contact ?? "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254
        || !name || name.length > 100 || artist.length > 80
        || !documentNumber || documentNumber.length > 30 || !phone || phone.length > 40
        || !address || address.length > 180 || emergencyContact.length > 120
        || (birthDate && !/^\d{4}-\d{2}-\d{2}$/.test(birthDate))) {
      return reply({ error: "Revisá los datos obligatorios de la ficha del alumno." }, 400);
    }

    const publicSite = Deno.env.get("PUBLIC_SITE_URL")
      || "https://infovoidsystem-coder.github.io/musik-sitio-app";
    const redirectTo = new URL("club.html?invite=1", publicSite.replace(/\/$/, "") + "/").href;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo,
      data: { full_name: name },
    });
    if (error || !data.user) {
      return reply({ error: error?.message ?? "No pudimos invitar al alumno." }, 400);
    }
    const { data: savedProfile, error: saveError } = await admin.from("profiles").update({
      artist_name: artist || null,
      document_number: documentNumber,
      phone,
      address,
      birth_date: birthDate || null,
      emergency_contact: emergencyContact || null,
    }).eq("id", data.user.id).eq("role", "student").select("id").maybeSingle();
    return reply({ invited: true, profile_saved: !saveError && Boolean(savedProfile) });
  } catch {
    return reply({ error: "No pudimos enviar la invitación." }, 500);
  }
});
