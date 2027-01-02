"use client";

import * as React from "react";
import { Lock } from "lucide-react";
import { Button, Card, Input, Label } from "@/components/ui/primitives";
import { Logo } from "@/components/logo";
import { IDENTITAS } from "@/lib/identitas";
import { PasswordInput } from "@/components/ui/password-input";

export default function LoginPage() {
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim().toLowerCase(), password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Username atau password salah.");
        return;
      }
      window.location.replace("/");
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col bg-[#f4f6f1] md:items-center md:justify-center md:py-10">
      <div className="w-full md:max-w-sm">
        <div className="flex flex-col items-center bg-[#1f4d2e] px-5 pt-[calc(28px+env(safe-area-inset-top))] pb-14 text-center text-white md:rounded-t-2xl">
          <Logo className="mb-3 h-20 w-20 border-2 border-white/40" />
          <h1 className="text-2xl font-bold">{IDENTITAS.nama}</h1>
          <p className="mt-1 text-base text-white/90">{IDENTITAS.kelompok}</p>
        </div>

        <div className="-mt-8 px-4 pb-6">
        <Card className="p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="username">Nama pengguna (username)</Label>
              <Input
                id="username"
                name="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                aria-describedby={error ? "login-error" : undefined}
                spellCheck={false}
                autoCapitalize="none"
                placeholder="Contoh: admin"
                required
              />
            </div>

            <div>
              <Label htmlFor="password">Kata sandi (password)</Label>
              <PasswordInput
                id="password"
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Password"
                required
              />
            </div>

            {error && (
              <div
                id="login-error"
                role="alert"
                className="rounded-lg bg-[#fee2e2] px-3 py-2.5 text-sm font-medium text-[#991b1b]"
              >
                {error}
              </div>
            )}

            <Button type="submit" size="lg" disabled={loading} className="w-full">
              <Lock className="h-4 w-4" />
              {loading ? "Memeriksa..." : "Masuk"}
            </Button>
          </form>

          <p className="mt-4 text-center text-sm text-[#5b6b56]">
            Lupa password? Hubungi Admin kelompok untuk mengatur ulang.
          </p>
        </Card>
        </div>
      </div>
    </main>
  );
}
