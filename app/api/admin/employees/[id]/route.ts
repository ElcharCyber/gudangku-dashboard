import { NextResponse } from "next/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { requireAdmin } from "@/utils/supabase/authorize-admin";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const authorization = await requireAdmin();
  if ("response" in authorization) return authorization.response;

  const { id } = await context.params;
  if (id === authorization.user.id) {
    return NextResponse.json({ error: "Admin tidak dapat menonaktifkan akunnya sendiri." }, { status: 400 });
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Konfigurasi Supabase Admin tidak tersedia.";
    return NextResponse.json({ error: message }, { status: 503 });
  }

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .update({ is_active: false })
    .eq("id", id)
    .eq("role", "staff")
    .select("id")
    .maybeSingle();

  if (profileError) {
    return NextResponse.json({ error: `Profil karyawan gagal dinonaktifkan: ${profileError.message}` }, { status: 500 });
  }
  if (!profile) {
    return NextResponse.json({ error: "Karyawan tidak ditemukan atau bukan staff." }, { status: 404 });
  }

  const { error: banError } = await admin.auth.admin.updateUserById(id, { ban_duration: "876000h" });
  if (banError) {
    return NextResponse.json(
      { error: `Profil dinonaktifkan, tetapi akun Auth gagal diblokir: ${banError.message}` },
      { status: 500 },
    );
  }

  return NextResponse.json({ id, is_active: false });
}
