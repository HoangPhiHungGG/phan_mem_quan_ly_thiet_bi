"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Edit3, Package, Plus, Warehouse as WarehouseIcon } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { WarehouseSelectionProvider } from "@/components/inventory/warehouse-selection";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { Input, Select, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { CardSkeleton, TableSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api";
import { loadCatalogOptions, type CatalogOption } from "@/lib/catalogs";
import { cn } from "@/lib/utils";
import WarehouseDetailPage from "./[id]/page";

type Warehouse = {
  _id: string;
  name: string;
  description?: string;
  address?: string;
  managerKeeperId?: { _id?: string; displayName?: string };
  isActive: boolean;
};

type Summary = {
  warehouse: Warehouse;
  devices: { total: number };
};

export default function WarehousePage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [summaries, setSummaries] = useState<Record<string, Summary>>({});
  const [selectedId, setSelectedId] = useState("");
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [keepers, setKeepers] = useState<CatalogOption[]>([]);
  const canManage = hasPermission("warehouses.manage");

  const load = useCallback(async () => {
    try {
      setState("loading");
      const result = await apiFetch<{ data: Warehouse[] }>("/api/warehouses");
      setWarehouses(result.data);
      void loadCatalogOptions("keepers")
        .then(setKeepers)
        .catch(() => undefined);
      const pairs = await Promise.all(
        result.data.map(async (warehouse) => {
          const response = await apiFetch<{ data: Summary }>(
            `/api/inventory/warehouses/${warehouse._id}`,
          );
          return [warehouse._id, response.data] as const;
        }),
      );
      setSummaries(Object.fromEntries(pairs));
      setSelectedId((current) => {
        const remembered = window.localStorage.getItem(
          "pmqltb:selectedWarehouse",
        );
        const candidate = current || remembered || "";
        return result.data.some((item) => item._id === candidate)
          ? candidate
          : (result.data[0]?._id ?? "");
      });
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (selectedId)
      window.localStorage.setItem("pmqltb:selectedWarehouse", selectedId);
  }, [selectedId]);

  async function createWarehouse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    if (!name) {
      setFormError("Vui lòng nhập tên kho.");
      return;
    }
    try {
      setSaving(true);
      const result = await apiFetch<{ data: Warehouse }>("/api/warehouses", {
        method: "POST",
        body: JSON.stringify({
          name,
          description:
            String(form.get("description") ?? "").trim() || undefined,
          address: String(form.get("address") ?? "").trim() || undefined,
          managerKeeperId:
            String(form.get("managerKeeperId") ?? "").trim() || undefined,
        }),
      });
      toast.success("Đã tạo kho mới");
      setShowCreate(false);
      await load();
      setSelectedId(result.data._id);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Không thể tạo kho.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateWarehouse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedId) return;
    setFormError("");
    const form = new FormData(event.currentTarget);
    try {
      setSaving(true);
      await apiFetch(`/api/warehouses/${selectedId}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: String(form.get("name") ?? "").trim(),
          address: String(form.get("address") ?? "").trim(),
          managerKeeperId: String(form.get("managerKeeperId") ?? "").trim(),
          description: String(form.get("description") ?? "").trim(),
        }),
      });
      toast.success("Đã cập nhật thông tin kho");
      setShowEdit(false);
      await load();
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Không thể cập nhật kho.",
      );
    } finally {
      setSaving(false);
    }
  }

  const totals = useMemo(
    () =>
      Object.values(summaries).reduce(
        (value, item) => ({
          devices: value.devices + item.devices.total,
        }),
        { devices: 0 },
      ),
    [summaries],
  );

  if (state === "loading") {
    return (
      <div className="space-y-5">
        <CardSkeleton count={2} />
        <TableSkeleton rows={6} cols={5} />
      </div>
    );
  }

  if (state === "error") {
    return (
      <ErrorState
        title="Không thể tải dữ liệu kho"
        description="Vui lòng kiểm tra kết nối và thử lại."
        onRetry={() => void load()}
      />
    );
  }

  const activeWarehouse = warehouses.find((item) => item._id === selectedId);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Kho thiết bị IT"
        description="Quản lý tồn kho, vị trí lưu trữ và lịch sử giao dịch của từng kho"
        actions={
          <div className="flex flex-wrap gap-2">
            {selectedId && canManage && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setFormError("");
                  setShowEdit(true);
                }}
              >
                <Edit3 className="h-4 w-4" />
                Sửa kho hiện tại
              </Button>
            )}
            {canManage && (
              <Button
                size="sm"
                onClick={() => {
                  setFormError("");
                  setShowCreate(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Thêm kho mới
              </Button>
            )}
          </div>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="flex items-center gap-4 p-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
              <WarehouseIcon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-medium text-[#64748B]">Tổng số kho</p>
              <p className="text-2xl font-bold tabular-nums text-[#1E293B]">
                {warehouses.length.toLocaleString("vi-VN")}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Package className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-medium text-[#64748B]">
                Tổng thiết bị đang quản lý tại kho
              </p>
              <p className="text-2xl font-bold tabular-nums text-[#1E293B]">
                {totals.devices.toLocaleString("vi-VN")}
              </p>
            </div>
          </CardContent>
        </Card>
      </section>

      {warehouses.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {warehouses.map((warehouse) => {
            const active = selectedId === warehouse._id;
            return (
              <button
                type="button"
                key={warehouse._id}
                onClick={() => setSelectedId(warehouse._id)}
                className={cn(
                  "rounded-xl border px-4 py-2 text-sm font-medium transition-colors",
                  active
                    ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                    : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50",
                )}
              >
                {warehouse.name}
              </button>
            );
          })}
        </div>
      )}

      {!warehouses.length ? (
        <EmptyState
          icon={<WarehouseIcon className="h-6 w-6" />}
          title="Chưa có kho nào trong hệ thống"
          action={
            canManage
              ? { label: "Thêm kho đầu tiên", onClick: () => setShowCreate(true) }
              : undefined
          }
        />
      ) : (
        selectedId && (
          <WarehouseSelectionProvider key={selectedId} warehouseId={selectedId}>
            <WarehouseDetailPage />
          </WarehouseSelectionProvider>
        )
      )}

      {/* Modal tạo kho */}
      <Dialog
        open={showCreate}
        onOpenChange={setShowCreate}
        title="Thêm kho thiết bị mới"
      >
        <form onSubmit={createWarehouse} className="grid gap-4 sm:grid-cols-2">
          {formError && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 sm:col-span-2">
              {formError}
            </p>
          )}
          <Input name="name" label="Tên kho *" required maxLength={150} />
          <Input name="address" label="Địa chỉ / Vị trí" maxLength={300} />
          <Select
            name="managerKeeperId"
            label="Người phụ trách"
            placeholder="-- Không chọn --"
            options={keepers}
            wrapperClassName="sm:col-span-2"
          />
          <Textarea
            name="description"
            label="Mô tả"
            maxLength={500}
            wrapperClassName="sm:col-span-2"
          />
          <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4 sm:col-span-2">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setShowCreate(false)}
            >
              Hủy
            </Button>
            <Button type="submit" loading={saving}>
              Lưu kho
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Modal sửa kho */}
      <Dialog
        open={showEdit && Boolean(activeWarehouse)}
        onOpenChange={setShowEdit}
        title="Cập nhật thông tin kho"
      >
        {activeWarehouse && (
          <form onSubmit={updateWarehouse} className="grid gap-4 sm:grid-cols-2">
            {formError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 sm:col-span-2">
                {formError}
              </p>
            )}
            <Input
              name="name"
              label="Tên kho *"
              required
              defaultValue={activeWarehouse.name}
            />
            <Input
              name="address"
              label="Địa chỉ / Vị trí"
              defaultValue={activeWarehouse.address ?? ""}
            />
            <Select
              name="managerKeeperId"
              label="Người phụ trách"
              placeholder="-- Không chọn --"
              options={keepers}
              defaultValue={activeWarehouse.managerKeeperId?._id ?? ""}
              wrapperClassName="sm:col-span-2"
            />
            <Textarea
              name="description"
              label="Mô tả"
              defaultValue={activeWarehouse.description ?? ""}
              wrapperClassName="sm:col-span-2"
            />
            <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4 sm:col-span-2">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setShowEdit(false)}
              >
                Hủy
              </Button>
              <Button type="submit" loading={saving}>
                Lưu thay đổi
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
