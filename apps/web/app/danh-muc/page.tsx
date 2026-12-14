"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Edit3, FolderTree, Plus, Search, Trash2 } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { Input, Select, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { TableSkeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { apiFetch } from "@/lib/api";
import { loadCatalogOptions, type CatalogOption } from "@/lib/catalogs";
import { useDebounce } from "@/lib/hooks";
import { cn } from "@/lib/utils";

type FieldDef = {
  name: string;
  label: string;
  selectFrom?: string;
  required?: boolean;
  textarea?: boolean;
  type?: string;
};

type CatalogDef = {
  key: string;
  label: string;
  hasCode: boolean;
  fields: FieldDef[];
};

const CATALOGS: CatalogDef[] = [
  {
    key: "departments",
    label: "Phòng ban",
    hasCode: false,
    fields: [
      { name: "parentId", label: "Phòng ban cha", selectFrom: "departments" },
    ],
  },
  {
    key: "warehouses",
    label: "Kho",
    hasCode: false,
    fields: [
      { name: "departmentId", label: "Bộ phận", selectFrom: "departments" },
    ],
  },
  {
    key: "locations",
    label: "Vị trí",
    hasCode: false,
    fields: [
      {
        name: "warehouseId",
        label: "Kho",
        selectFrom: "warehouses",
        required: true,
      },
    ],
  },
  {
    key: "keepers",
    label: "Người giữ",
    hasCode: false,
    fields: [
      { name: "employeeCode", label: "Mã nhân viên" },
      { name: "departmentId", label: "Bộ phận", selectFrom: "departments" },
      { name: "phone", label: "Điện thoại" },
      { name: "note", label: "Ghi chú", textarea: true },
    ],
  },
  {
    key: "suppliers",
    label: "Nhà cung cấp",
    hasCode: false,
    fields: [
      { name: "phone", label: "Điện thoại" },
      { name: "email", label: "Email", type: "email" },
      { name: "address", label: "Địa chỉ", textarea: true },
    ],
  },
  { key: "device-types", label: "Loại thiết bị", hasCode: false, fields: [] },
  {
    key: "device-models",
    label: "Model thiết bị",
    hasCode: false,
    fields: [
      {
        name: "deviceTypeId",
        label: "Loại thiết bị",
        selectFrom: "device-types",
      },
    ],
  },
];

type Row = Record<string, unknown> & { _id: string; isActive: boolean };

type ListResult = {
  data: Row[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};

export default function CatalogPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const [type, setType] = useState("device-types");
  const [q, setQ] = useState("");
  const debouncedQ = useDebounce(q, 300);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [rows, setRows] = useState<Row[]>([]);
  const [meta, setMeta] = useState<ListResult["meta"] | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [editingRow, setEditingRow] = useState<Row | null>(null);
  const [deletingRow, setDeletingRow] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [options, setOptions] = useState<Record<string, CatalogOption[]>>({});

  const def = CATALOGS.find((item) => item.key === type) ?? CATALOGS[0];
  const canManage = hasPermission("catalog.manage");

  const loadOptions = useCallback(async () => {
    const need = new Set<string>();
    for (const field of def.fields)
      if (field.selectFrom) need.add(field.selectFrom);
    const entries = await Promise.all(
      [...need].map(async (key) => [
        key,
        await loadCatalogOptions(key).catch(() => []),
      ]),
    );
    setOptions(Object.fromEntries(entries));
  }, [def]);

  const load = useCallback(() => {
    if (!hasPermission("catalog.read")) {
      setState("error");
      return;
    }
    setState("loading");
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (debouncedQ.trim()) params.set("q", debouncedQ.trim());
    apiFetch<ListResult>(`/api/catalog/${type}?${params}`)
      .then((result) => {
        setRows(result.data);
        setMeta(result.meta);
        setState("ready");
      })
      .catch(() => setState("error"));
  }, [hasPermission, type, page, limit, debouncedQ]);

  useEffect(() => load(), [load]);
  useEffect(() => {
    void loadOptions();
  }, [loadOptions]);

  useEffect(() => {
    setPage(1);
    setShowCreate(false);
    setEditingRow(null);
    setFormError("");
  }, [type]);

  async function submitCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const form = new FormData(event.currentTarget);
    const body: Record<string, unknown> = { name: form.get("name") };
    for (const field of def.fields)
      body[field.name] = form.get(field.name) || undefined;
    setSaving(true);
    try {
      await apiFetch(`/api/catalog/${type}`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      toast.success(`Đã thêm ${def.label.toLowerCase()} mới`);
      setShowCreate(false);
      load();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Không thể tạo.");
    } finally {
      setSaving(false);
    }
  }

  async function submitEdit(event: FormEvent<HTMLFormElement>) {
    if (!editingRow) return;
    event.preventDefault();
    setFormError("");
    const form = new FormData(event.currentTarget);
    const body: Record<string, unknown> = { name: form.get("name") };
    for (const field of def.fields)
      if (field.name !== "code")
        body[field.name] = form.get(field.name) || undefined;
    setSaving(true);
    try {
      await apiFetch(`/api/catalog/${type}/${editingRow._id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      toast.success(`Đã cập nhật ${def.label.toLowerCase()}`);
      setEditingRow(null);
      load();
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Không thể cập nhật.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(row: Row) {
    try {
      await apiFetch(`/api/catalog/${type}/${row._id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !row.isActive }),
      });
      toast.success(row.isActive ? "Đã ngừng sử dụng" : "Đã kích hoạt lại");
      load();
    } catch (error) {
      toast.error(
        "Không thể đổi trạng thái",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    }
  }

  async function confirmRemove() {
    if (!deletingRow) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/catalog/${type}/${deletingRow._id}`, {
        method: "DELETE",
      });
      toast.success("Đã xóa danh mục");
      setDeletingRow(null);
      load();
    } catch (error) {
      toast.error(
        "Không thể xóa danh mục",
        error instanceof Error ? error.message : "Danh mục có thể đang được sử dụng.",
      );
    } finally {
      setDeleting(false);
    }
  }

  function refLabel(row: Row, field: FieldDef): string {
    if (!field.selectFrom) {
      const value = row[field.name];
      return value ? String(value) : "—";
    }
    const ref = row[field.name] as {
      name?: string;
      displayName?: string;
    } | null;
    return ref ? String(ref.name ?? ref.displayName ?? "—") : "—";
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Cài đặt danh mục"
        description="Quản lý danh mục chuẩn cho toàn bộ hệ thống thiết bị IT"
        actions={
          canManage && (
            <Button
              size="sm"
              onClick={() => {
                setFormError("");
                setShowCreate(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Thêm {def.label.toLowerCase()}
            </Button>
          )
        }
      />

      <Tabs
        value={type}
        onChange={setType}
        items={CATALOGS.map((item) => ({ key: item.key, label: item.label }))}
      />

      <Card>
        <CardContent className="p-4">
          <div className="max-w-sm">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="search"
                value={q}
                onChange={(event) => {
                  setQ(event.target.value);
                  setPage(1);
                }}
                placeholder={`Tìm kiếm ${def.label.toLowerCase()}...`}
                className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white pl-9 pr-3 text-sm text-[#1E293B] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {state === "loading" ? (
        <TableSkeleton rows={6} cols={4} />
      ) : state === "error" ? (
        <ErrorState
          title="Không thể tải danh mục"
          description="Bạn không có quyền hoặc đã xảy ra lỗi khi tải dữ liệu."
          onRetry={load}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<FolderTree className="h-6 w-6" />}
          title={`Chưa có ${def.label.toLowerCase()} nào`}
          action={
            canManage
              ? {
                  label: `Thêm ${def.label.toLowerCase()}`,
                  onClick: () => setShowCreate(true),
                }
              : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          <TableContainer>
            <Table>
              <TableHeader>
                <tr>
                  {def.hasCode && <TableHead>Mã</TableHead>}
                  <TableHead>Tên</TableHead>
                  {def.fields.map((field) => (
                    <TableHead key={field.name}>{field.label}</TableHead>
                  ))}
                  <TableHead>Trạng thái</TableHead>
                  {canManage && <TableHead className="text-right">Thao tác</TableHead>}
                </tr>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow
                    key={row._id}
                    className={cn(!row.isActive && "opacity-60")}
                  >
                    {def.hasCode && (
                      <TableCell className="font-semibold text-[#2563EB]">
                        {String(row.code ?? "—")}
                      </TableCell>
                    )}
                    <TableCell className="font-medium text-[#1E293B]">
                      {String(row.name ?? row.displayName ?? "—")}
                    </TableCell>
                    {def.fields.map((field) => (
                      <TableCell key={field.name} className="text-xs text-[#475569]">
                        {refLabel(row, field)}
                      </TableCell>
                    ))}
                    <TableCell>
                      <Badge dot variant={row.isActive ? "success" : "neutral"}>
                        {row.isActive ? "Đang dùng" : "Ngừng sử dụng"}
                      </Badge>
                    </TableCell>
                    {canManage && (
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setFormError("");
                              setEditingRow(row);
                            }}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Sửa
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => void toggleActive(row)}
                          >
                            {row.isActive ? "Ngừng SD" : "Kích hoạt"}
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="text-red-600 hover:bg-red-50"
                            onClick={() => setDeletingRow(row)}
                            aria-label="Xóa"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          <Pagination
            page={meta?.page ?? 1}
            totalPages={meta?.totalPages ?? 1}
            total={meta?.total}
            limit={limit}
            onLimitChange={(next) => {
              setLimit(next);
              setPage(1);
            }}
            onChange={setPage}
          />
        </div>
      )}

      {/* Modal Tạo */}
      <Dialog
        open={showCreate}
        onOpenChange={setShowCreate}
        title={`Thêm ${def.label.toLowerCase()} mới`}
      >
        <form onSubmit={submitCreate} className="grid gap-4 sm:grid-cols-2">
          {formError && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 sm:col-span-2">
              {formError}
            </p>
          )}
          <Input
            name="name"
            label="Tên *"
            required
            maxLength={150}
            wrapperClassName={def.fields.length === 0 ? "sm:col-span-2" : ""}
          />
          {def.fields.map((field) =>
            field.selectFrom ? (
              <Select
                key={field.name}
                name={field.name}
                label={field.label}
                placeholder="-- Không chọn --"
                options={options[field.selectFrom] ?? []}
                required={field.required}
              />
            ) : field.textarea ? (
              <Textarea
                key={field.name}
                name={field.name}
                label={field.label}
                wrapperClassName="sm:col-span-2"
              />
            ) : (
              <Input
                key={field.name}
                name={field.name}
                label={field.label}
                type={field.type ?? "text"}
              />
            ),
          )}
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
              Lưu danh mục
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Modal Sửa */}
      <Dialog
        open={Boolean(editingRow)}
        onOpenChange={(open) => {
          if (!open) setEditingRow(null);
        }}
        title={`Cập nhật ${def.label.toLowerCase()}`}
      >
        {editingRow && (
          <form onSubmit={submitEdit} className="grid gap-4 sm:grid-cols-2">
            {formError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 sm:col-span-2">
                {formError}
              </p>
            )}
            <Input
              name="name"
              label="Tên *"
              defaultValue={String(
                editingRow.name ?? editingRow.displayName ?? "",
              )}
              required
              wrapperClassName={def.fields.length === 0 ? "sm:col-span-2" : ""}
            />
            {def.fields.map((field) =>
              field.selectFrom ? (
                <Select
                  key={field.name}
                  name={field.name}
                  label={field.label}
                  placeholder="-- Không chọn --"
                  options={options[field.selectFrom] ?? []}
                  defaultValue={
                    (editingRow[field.name] as { _id?: string } | null)?._id ??
                    ""
                  }
                />
              ) : field.textarea ? (
                <Textarea
                  key={field.name}
                  name={field.name}
                  label={field.label}
                  defaultValue={
                    editingRow[field.name]
                      ? String(editingRow[field.name])
                      : ""
                  }
                  wrapperClassName="sm:col-span-2"
                />
              ) : (
                <Input
                  key={field.name}
                  name={field.name}
                  label={field.label}
                  defaultValue={
                    editingRow[field.name]
                      ? String(editingRow[field.name])
                      : ""
                  }
                />
              ),
            )}
            <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4 sm:col-span-2">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setEditingRow(null)}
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

      <ConfirmDialog
        open={Boolean(deletingRow)}
        onOpenChange={(open) => {
          if (!open) setDeletingRow(null);
        }}
        title="Xác nhận xóa danh mục"
        description={`Bạn có chắc muốn xóa "${String(deletingRow?.name ?? deletingRow?.displayName ?? "")}"?`}
        confirmLabel="Xóa danh mục"
        destructive
        loading={deleting}
        onConfirm={confirmRemove}
      />
    </div>
  );
}
