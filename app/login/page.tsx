"use client";

import { ArrowRight, Boxes, ShieldCheck } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [errorMessage, setErrorMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("error") === "invite") {
      setErrorMessage("Tautan undangan tidak valid atau sudah kedaluwarsa. Minta admin mengirim undangan baru.");
    }
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setErrorMessage("");
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim().toLowerCase();
    const password = String(data.get("password") ?? "");
    const supabase = createClient();

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({ email, password });
    if (authError || !authData.user) {
      setErrorMessage(authError?.message ?? "Login gagal. Periksa kembali kredensialmu.");
      setSubmitting(false);
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("is_active,role")
      .eq("id", authData.user.id)
      .maybeSingle();
    if (profileError || !profile?.is_active) {
      await supabase.auth.signOut();
      setErrorMessage(profileError ? `Profil gagal dimuat: ${profileError.message}` : "Akun belum aktif atau profil belum terdaftar.");
      setSubmitting(false);
      return;
    }

    router.replace("/");
    router.refresh();
  }

  return (
    <main className="login-screen">
      <div className="login-decoration decoration-one" /><div className="login-decoration decoration-two" />
      <section className="login-card">
        <Link className="brand login-brand" href="/"><span className="brand-mark"><Boxes size={21} strokeWidth={2.2} /></span><span>gudang<span className="brand-light">ku</span></span></Link>
        <div className="login-icon"><ShieldCheck size={23} /></div>
        <div className="login-heading"><span className="eyebrow">SELAMAT DATANG KEMBALI</span><h1>Masuk ke akunmu</h1><p>Gunakan akun Supabase Auth untuk mengakses dashboard.</p></div>
        <form className="login-form" onSubmit={signIn}>
          <label>Email<input type="email" name="email" placeholder="nama@perusahaan.com" autoComplete="username" required /></label>
          <label>Kata sandi<input type="password" name="password" placeholder="Masukkan kata sandi" autoComplete="current-password" required /></label>
          {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
          <button className="button button-primary login-submit" type="submit" disabled={submitting}>{submitting ? "Memeriksa akun..." : "Masuk ke dashboard"} <ArrowRight size={16} /></button>
        </form>
        <p className="login-terms">Akses dan role akun dikelola oleh administrator Gudangku.</p>
      </section>
      <div className="login-caption"><span>INVENTARIS JADI LEBIH MUDAH</span><span>© 2026 Gudangku</span></div>
    </main>
  );
}
