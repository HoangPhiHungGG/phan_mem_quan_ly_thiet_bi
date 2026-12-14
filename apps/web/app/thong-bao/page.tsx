"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { TableSkeleton } from "@/components/ui/skeleton";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";

type Item = {
  _id: string;
  title: string;
  message: string;
  severity: string;
  route?: string;
  isRead: boolean;
  createdAt: string;
};

export default function NotificationsPage() {
  const toast = useToast();
  const [status, setStatus] = useState("all");
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setItems(
        (
          await apiFetch<{ data: Item[] }>(
            `/api/notifications?status=${status}&limit=50`,
          )
        ).data,
      );
    } catch {
      setError("Không thể tải thông báo.");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void load();
  }, [load]);

  const readAll = async () => {
    await apiFetch("/api/notifications/read-all", { method: "PATCH" });
    toast.success("Đã đánh dấu tất cả thông báo là đã đọc");
    void load();
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader
        title="Thông báo hệ thống"
        description="Theo dõi các cảnh báo và công việc cần xử lý"
        actions={
          <Button variant="outline" size="sm" onClick={() => void readAll()}>
            <CheckCheck className="h-4 w-4" />
            Đánh dấu tất cả đã đọc
          </Button>
        }
      />

      <Tabs
        value={status}
        onChange={setStatus}
        items={[
          { key: "all", label: "Tất cả" },
          { key: "unread", label: "Chưa đọc" },
          { key: "read", label: "Đã đọc" },
        ]}
      />

      {loading ? (
        <TableSkeleton rows={5} cols={3} />
      ) : error ? (
        <ErrorState
          title="Không thể tải thông báo"
          description={error}
          onRetry={() => void load()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title={`Không có thông báo ${status === "unread" ? "chưa đọc" : "nào"}`}
        />
      ) : (
        <Card>
          <CardContent className="divide-y divide-[#E2E8F0] p-0">
            {items.map((item) => (
              <Link
                href={item.route ?? "/thong-bao"}
                key={item._id}
                className={`flex items-start gap-3 px-5 py-4 transition-colors hover:bg-slate-50 ${item.isRead ? "" : "bg-blue-50/35"}`}
              >
                <span
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.isRead ? "bg-transparent" : item.severity === "CRITICAL" ? "bg-red-600" : "bg-[#2563EB]"}`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#1E293B]">
                      {item.title}
                    </p>
                    {!item.isRead && <Badge variant="info">Mới</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-[#475569]">{item.message}</p>
                  <p className="mt-1.5 text-xs text-[#94A3B8]">
                    {new Intl.DateTimeFormat("vi-VN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(item.createdAt))}
                  </p>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
