"use client";

import { FormEvent, useState } from "react";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";

export default function ChangePasswordPage() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const data = new FormData(event.currentTarget);
    if (data.get("newPassword") !== data.get("confirmPassword")) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }
    setBusy(true);
    try {
      await apiFetch<void>("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword: data.get("currentPassword"),
          newPassword: data.get("newPassword"),
        }),
      });
      window.location.assign("/");
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Không thể đổi mật khẩu.",
      );
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F5F7FB] p-4">
      <div className="w-full max-w-[420px] rounded-2xl border border-[#E2E8F0] bg-white p-7 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#2563EB] text-white shadow-xs">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#1E293B]">Đổi mật khẩu</h1>
            <p className="text-xs text-[#64748B]">
              Bạn cần cập nhật mật khẩu trước khi tiếp tục sử dụng.
            </p>
          </div>
        </div>
        <form className="space-y-4" onSubmit={submit}>
          <PasswordInput name="currentPassword" label="Mật khẩu hiện tại" />
          <PasswordInput name="newPassword" label="Mật khẩu mới" policy />
          <PasswordInput name="confirmPassword" label="Xác nhận mật khẩu mới" />
          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700"
            >
              {error}
            </p>
          )}
          <Button className="h-10 w-full" loading={busy} type="submit">
            {busy ? "Đang cập nhật..." : "Xác nhận đổi mật khẩu"}
          </Button>
        </form>
      </div>
    </main>
  );
}

function PasswordInput({
  name,
  label,
  policy,
}: {
  name: string;
  label: string;
  policy?: boolean;
}) {
  return (
    <label className="block text-sm font-medium text-[#1E293B]">
      <span className="mb-1.5 block">{label}</span>
      <input
        className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm outline-none transition-colors focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
        name={name}
        type="password"
        minLength={12}
        maxLength={128}
        required
        pattern={policy ? "(?=.*[A-Za-z])(?=.*[0-9]).{12,}" : undefined}
        autoComplete={
          name === "currentPassword" ? "current-password" : "new-password"
        }
      />
      {policy && (
        <small className="mt-1 block text-xs font-normal text-[#64748B]">
          Tối thiểu 12 ký tự, bao gồm chữ cái và chữ số.
        </small>
      )}
    </label>
  );
}
