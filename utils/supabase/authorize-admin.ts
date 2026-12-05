import { NextResponse } from "next/server";
import { createClient } from "./server";

export async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { response: NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 }) };
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role,is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    return { response: NextResponse.json({ error: `Profil gagal diverifikasi: ${error.message}` }, { status: 500 }) };
  }
  if (!profile?.is_active || profile.role !== "admin") {
    return { response: NextResponse.json({ error: "Akses khusus admin." }, { status: 403 }) };
  }

  return { supabase, user };
}
