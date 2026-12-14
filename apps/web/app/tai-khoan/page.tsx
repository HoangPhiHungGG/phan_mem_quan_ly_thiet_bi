"use client";

import Link from "next/link";
import { KeyRound, ShieldCheck, UserCheck } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export default function AccountPage() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader
        title="Thông tin tài khoản"
        description="Thông tin cá nhân, vai trò và bảo mật phiên đăng nhập hiện tại"
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link href="/doi-mat-khau">
              <KeyRound className="h-4 w-4" />
              Đổi mật khẩu
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
              <UserCheck className="h-5 w-5" />
            </span>
            <div>
              <CardTitle>Hồ sơ người dùng</CardTitle>
              <CardDescription>Tài khoản nội bộ đang hoạt động</CardDescription>
            </div>
          </div>
          <Badge dot variant={user.status === "ACTIVE" ? "success" : "warning"}>
            {user.status === "ACTIVE" ? "Đang hoạt động" : user.status}
          </Badge>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-5 sm:grid-cols-2">
            <Field label="Họ và tên" value={user.displayName} />
            <Field label="Mã nhân viên" value={user.employeeCode} />
            <Field label="Email đăng nhập" value={user.email} />
            <Field label="Trạng thái" value={user.status} />
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <CardTitle>Vai trò & Quyền truy cập</CardTitle>
              <CardDescription>
                Được phân quyền bởi Quản trị viên hệ thống
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {user.roleCodes.length ? (
              user.roleCodes.map((role) => (
                <Badge key={role} variant="info">
                  {role}
                </Badge>
              ))
            ) : (
              <span className="text-sm text-[#64748B]">
                Chưa được gán vai trò.
              </span>
            )}
          </div>
          <p className="text-xs text-[#64748B]">
            Tổng số quyền đang có hiệu lực:{" "}
            <strong className="text-[#1E293B]">{user.permissions.length}</strong>{" "}
            quyền thao tác.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[#E2E8F0] bg-slate-50/40 px-4 py-3">
      <dt className="text-xs text-[#64748B]">{label}</dt>
      <dd className="mt-1 text-sm font-semibold text-[#1E293B]">{value}</dd>
    </div>
  );
}
