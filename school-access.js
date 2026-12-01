window.MusikSchool = {
  async getAccess(client, user, { roadmap = false } = {}) {
    const courseFields = "course_id,status,courses(id,title)";
    const loadCourses = fields => client.from("enrollments").select(fields)
      .eq("user_id", user.id).in("status", ["active", "completed"]);
    const roadmapFields = ",group:course_groups!enrollment_group_course(id,name,class_count,released_classes)";
    const [profile, enrollments, permissions] = await Promise.all([
      client.from("profiles").select("role").eq("id", user.id).maybeSingle(),
      loadCourses(roadmap ? courseFields + roadmapFields : courseFields),
      client.rpc("school_course_entitlements"),
    ]);
    const result = roadmap && ["42703", "PGRST200", "PGRST205"].includes(enrollments.error?.code)
      ? await loadCourses(courseFields) : enrollments;
    if (profile.error || result.error) throw profile.error || result.error;
    if (permissions.error?.code === "PGRST202") {
      const panel = await client.rpc("has_paid_panel_access");
      if (panel.error) throw panel.error;
      const courses = result.data || [];
      return { allowed: profile.data?.role === "student" && panel.data === true && courses.length > 0, courses };
    }
    if (permissions.error) throw permissions.error;
    const allowedIds = new Set((permissions.data || []).map(row => row.course_id));
    const courses = (result.data || []).filter(course => allowedIds.has(course.course_id));
    return { allowed: profile.data?.role === "student" && courses.length > 0, courses };
  },
};
