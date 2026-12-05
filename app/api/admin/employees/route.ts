import { NextResponse } from "next/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { requireAdmin } from "@/utils/supabase/authorize-admin";

export async function POST(request: Request) {
  const authorization = await requireAdmin();
  if ("response" in authorization) return authorization.response;

  let payload: { email?: unknown; full_name?: unknown; department?: unknown };
  try {
    payload = (await request.json()) as { email?: unknown; full_name?: unknown; department?: unknown };
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const fullName = typeof payload.full_name === "string" ? payload.full_name.trim() : "";
  const department = typeof payload.department === "string" ? payload.department.trim() : "";
  if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Nama lengkap dan alamat email yang valid wajib diisi." }, { status: 400 });
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Konfigurasi Supabase Admin tidak tersedia.";
    return NextResponse.json({ error: message }, { status: 503 });
  }

  const redirectTo = new URL("/auth/callback", request.url).toString();
  const { data: invitation, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName, role: "staff", department: department || null },
    redirectTo,
  });
  if (inviteError || !invitation.user) {
    return NextResponse.json(
      { error: inviteError?.message ?? "Supabase tidak mengembalikan user dari undangan." },
      { status: 400 },
    );
  }

  const { error: profileError } = await admin.from("profiles").upsert(
    {
      id: invitation.user.id,
      full_name: fullName,
      email,
      role: "staff",
      department: department || null,
      is_active: true,
    },
    { onConflict: "id" },
  );
  if (profileError) {
    const { error: rollbackError } = await admin.auth.admin.deleteUser(invitation.user.id);
    const rollbackMessage = rollbackError ? ` Akun undangan juga gagal dibatalkan: ${rollbackError.message}` : "";
    return NextResponse.json(
      { error: `Undangan terkirim, tetapi profil gagal disimpan: ${profileError.message}.${rollbackMessage}` },
      { status: 500 },
    );
  }

  return NextResponse.json({ id: invitation.user.id, email, full_name: fullName }, { status: 201 });
}
