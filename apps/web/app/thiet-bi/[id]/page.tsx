"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, Paperclip, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import {
  DeviceForm,
  type DeviceFormValues,
} from "@/components/equipment/device-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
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
import {
  DEVICE_GROUP_LABELS,
  DEVICE_TYPE_LABELS,
  USAGE_STATUS_LABELS,
  formatDate,
  formatMoney,
  getTechConditionVariant,
  getUsageStatusVariant,
  loadCatalogOptions,
  type CatalogOption,
} from "@/lib/catalogs";

type Ref = { _id: string; name?: string; displayName?: string } | null;

type DeviceDetail = {
  _id: string;
  name?: string;
  assetCode: string;
  serial?: string;
  deviceGroup?: string;
  manufacturer?: string;
  specifications?: Record<string, unknown>;
  modelId: Ref;
  deviceTypeId: Ref;
  supplierId: Ref;
  purchasedAt?: string;
  purchasePrice?: number;
  warrantyUntil?: string;
  techCondition: string;
  usageStatus: string;
  warehouseId: Ref;
  locationId: Ref;
  departmentId: Ref;
  keeperId: Ref;
  attachments: { name: string; url?: string; note?: string }[];
  notes?: string;
};

type Attachment = { name: string; url?: string; note?: string };

type RepairHistory = {
  _id: string;
  code: string;
  repairDate: string;
  issueDescription: string;
  vendor?: string;
  repairType: string;
  totalCost: number;
  result?: string;
  status: string;
};

type OperationHistory = {
  _id: string;
  code: string;
  type: string;
  status: string;
  operationDate: string;
  reason?: string;
};

type LiquidationHistory = {
  _id: string;
  code: string;
  liquidationDate?: string;
  method: string;
  totalValue: number;
  completedBy?: Ref;
  lines: Array<{ deviceId?: Ref; liquidationValue: number }>;
};

const LIQUIDATION_METHOD_LABELS: Record<string, string> = {
  SALE: "Bán",
  DESTROY: "Tiêu hủy",
  DONATE: "Cho/tặng",
  TRANSFER: "Chuyển nhượng",
  OTHER: "Khác",
};

const REPAIR_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Nháp",
  RECEIVED: "Đã tiếp nhận",
  REPAIRING: "Đang sửa chữa",
  COMPLETED: "Hoàn tất",
  CANCELLED: "Đã hủy",
  UNREPAIRABLE: "Không thể sửa",
};

const REPAIR_TYPE_LABELS: Record<string, string> = {
  INTERNAL: "Nội bộ",
  WARRANTY: "Bảo hành",
  EXTERNAL: "Đơn vị bên ngoài",
};

const OPERATION_TYPE_LABELS: Record<string, string> = {
  ISSUE: "Cấp phát",
  RECOVERY: "Thu hồi",
  TRANSFER: "Chuyển kho",
  LOAN: "Mượn thiết bị",
};

const OPERATION_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Nháp",
  PENDING: "Chờ xử lý",
  IN_TRANSIT: "Đang vận chuyển",
  PARTIAL: "Đã trả một phần",
  COMPLETED: "Hoàn tất",
  REJECTED: "Từ chối",
};

export default function DeviceDetailPage() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [device, setDevice] = useState<DeviceDetail | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [tab, setTab] = useState("overview");
  const [formError, setFormError] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingAttachments, setSavingAttachments] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [repairHistory, setRepairHistory] = useState<RepairHistory[]>([]);
  const [operationHistory, setOperationHistory] = useState<OperationHistory[]>([]);
  const [liquidationHistory, setLiquidationHistory] = useState<
    LiquidationHistory[]
  >([]);
  const [opts, setOpts] = useState<Record<string, CatalogOption[]>>({});

  const canManage = hasPermission("devices.manage");
  const canManageCatalog = hasPermission("catalog.manage");
  const canViewOperationHistory = hasPermission("operations.read");

  const load = useCallback(() => {
    setState("loading");
    apiFetch<{ data: DeviceDetail }>(`/api/devices/${id}`)
      .then((result) => {
        setDevice(result.data);
        setAttachments(result.data.attachments ?? []);
        setState("ready");
      })
      .catch(() => setState("error"));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (window.location.hash === "#edit-profile") setTab("edit");
      if (window.location.hash === "#repairs") setTab("repairs");
      if (window.location.hash === "#history") setTab("history");
    }
  }, []);

  useEffect(() => {
    if (!hasPermission("repair.view")) return;
    apiFetch<{ data: RepairHistory[] }>(`/api/repairs/device/${id}/history`)
      .then((result) => setRepairHistory(result.data))
      .catch(() => setRepairHistory([]));
  }, [hasPermission, id]);

  useEffect(() => {
    if (!hasPermission("operations.read")) return;
    Promise.all([
      apiFetch<{ data: OperationHistory[] }>(
        `/api/operations?deviceId=${encodeURIComponent(id)}&limit=100`,
      ),
      apiFetch<{ data: OperationHistory[] }>(
        `/api/operations?type=LOAN&deviceId=${encodeURIComponent(id)}&limit=100`,
      ),
    ])
      .then(([operations, loans]) =>
        setOperationHistory(
          [...operations.data, ...loans.data].sort(
            (a, b) =>
              new Date(b.operationDate).getTime() -
              new Date(a.operationDate).getTime(),
          ),
        ),
      )
      .catch(() => setOperationHistory([]));
  }, [hasPermission, id]);

  useEffect(() => {
    if (!hasPermission("liquidation.view")) return;
    apiFetch<{ data: LiquidationHistory[] }>(
      `/api/liquidations/device/${id}/history`,
    )
      .then((result) => setLiquidationHistory(result.data))
      .catch(() => setLiquidationHistory([]));
  }, [hasPermission, id]);

  useEffect(() => {
    Promise.all([
      loadCatalogOptions("device-models"),
      loadCatalogOptions("device-types"),
      loadCatalogOptions("suppliers"),
      loadCatalogOptions("warehouses"),
      loadCatalogOptions("departments"),
      loadCatalogOptions("keepers"),
      loadCatalogOptions("locations"),
    ])
      .then(
        ([
          models,
          deviceTypes,
          suppliers,
          warehouses,
          departments,
          keepers,
          locations,
        ]) =>
          setOpts({
            models,
            deviceTypes,
            suppliers,
            warehouses,
            departments,
            keepers,
            locations,
          }),
      )
      .catch(() => undefined);
  }, []);

  function addOption(key: string, option: CatalogOption) {
    setOpts((current) => ({
      ...current,
      [key]: [...(current[key] ?? []), option].sort((a, b) =>
        a.label.localeCompare(b.label, "vi"),
      ),
    }));
  }

  // Trạng thái sử dụng cũ (legacy) vẫn còn trong một số bản ghi cũ nhưng
  // không còn thuộc enum USAGE_STATUSES của backend, ví dụ IT-LAP-101 có
  // usageStatus = "IN_STOCK". Chuẩn hóa về giá trị hiện tại tương đương
  // trước khi gửi PATCH để tránh lỗi validation 400. Thiết bị khác đã có
  // giá trị hợp lệ thì giữ nguyên, không ảnh hưởng dữ liệu của chúng.
  const LEGACY_USAGE_STATUS: Record<string, string> = {
    IN_STOCK: "CHUA_SU_DUNG",
  };

  async function saveProfile(values: DeviceFormValues) {
    setFormError("");
    setSavingProfile(true);
    try {
      const cleanedSpecs = Object.fromEntries(
        Object.entries(values.specifications)
          .map(([k, v]) => [k, v.trim()])
          .filter(([, v]) => Boolean(v)),
      );
      const usageStatus =
        LEGACY_USAGE_STATUS[values.usageStatus] ?? values.usageStatus;
      await apiFetch(`/api/devices/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: values.name.trim() || undefined,
          deviceGroup: values.deviceGroup,
          deviceTypeId: values.deviceTypeId || undefined,
          manufacturer: values.manufacturer.trim() || undefined,
          supplierId: values.supplierId || undefined,
          warehouseId: values.warehouseId || undefined,
          departmentId: values.departmentId || undefined,
          keeperId: values.keeperId || undefined,
          locationId: values.locationId || undefined,
          usageStatus: usageStatus || undefined,
          assetCode: values.assetCode.trim() || undefined,
          purchasedAt: values.purchasedAt || undefined,
          purchasePrice: values.purchasePrice.trim()
            ? Number(values.purchasePrice)
            : undefined,
          warrantyUntil: values.warrantyUntil || undefined,
          techCondition: values.techCondition,
          notes: values.notes.trim() || undefined,
          specifications: cleanedSpecs,
        }),
      });
      toast.success("Đã cập nhật hồ sơ thiết bị");
      load();
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Không thể lưu hồ sơ.",
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function saveAttachments() {
    setFormError("");
    setSavingAttachments(true);
    try {
      await apiFetch(`/api/devices/${id}/attachments`, {
        method: "PATCH",
        body: JSON.stringify({
          attachments: attachments.filter((item) => item.name.trim()),
        }),
      });
      toast.success("Đã lưu danh sách tệp đính kèm");
      load();
    } catch (error) {
      toast.error(
        "Không thể lưu tệp đính kèm",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      setSavingAttachments(false);
    }
  }

  if (state === "loading") {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (state === "error" || !device) {
    return (
      <ErrorState
        title="Không thể tải hồ sơ thiết bị"
        description="Thiết bị không tồn tại hoặc bạn không có quyền xem."
        onRetry={load}
      />
    );
  }

  const specsEntries = Object.entries(device.specifications ?? {}).filter(
    ([, value]) => value !== undefined && value !== null && String(value).trim() !== "",
  );

  const tabItems = [
    { key: "overview", label: "Thông tin chi tiết" },
    ...(canManage ? [{ key: "edit", label: "Chỉnh sửa hồ sơ" }] : []),
    ...(canViewOperationHistory
      ? [{ key: "history", label: "Lịch sử sử dụng", count: operationHistory.length }]
      : []),
    ...(hasPermission("repair.view")
      ? [{ key: "repairs", label: "Lịch sử sửa chữa", count: repairHistory.length }]
      : []),
    ...(hasPermission("liquidation.view")
      ? [
          {
            key: "liquidations",
            label: "Thanh lý",
            count: liquidationHistory.length,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <div>
        <Link
          href="/thiet-bi"
          className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] transition-colors hover:text-[#2563EB]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Quay lại danh sách thiết bị
        </Link>
        <PageHeader
          title={`${device.assetCode}${device.name ? ` · ${device.name}` : ""}`}
          description={`${DEVICE_GROUP_LABELS[device.deviceGroup ?? ""] ?? device.deviceTypeId?.name ?? "Thiết bị IT"} · Model: ${device.modelId?.name ?? "—"}`}
          actions={
            <div className="flex items-center gap-2">
              <Badge dot variant={getUsageStatusVariant(device.usageStatus)}>
                {USAGE_STATUS_LABELS[device.usageStatus] ?? device.usageStatus}
              </Badge>
              <Badge variant={getTechConditionVariant(device.techCondition)}>
                {DEVICE_TYPE_LABELS[device.techCondition] ?? device.techCondition}
              </Badge>
            </div>
          }
          className="mb-0"
        />
      </div>

      <Tabs items={tabItems} value={tab} onChange={setTab} />

      {tab === "overview" && (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <div>
                <CardTitle>Hồ sơ tài sản</CardTitle>
                <CardDescription>
                  Thông tin định danh, mua sắm và vị trí quản lý hiện tại
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                <InfoField label="Mã thiết bị" value={device.assetCode} strong />
                <InfoField label="Tên thiết bị" value={device.name ?? "—"} />
                <InfoField
                  label="Nhóm thiết bị"
                  value={
                    DEVICE_GROUP_LABELS[device.deviceGroup ?? ""] ??
                    device.deviceGroup ??
                    "—"
                  }
                />
                <InfoField
                  label="Loại thiết bị"
                  value={device.deviceTypeId?.name ?? "—"}
                />
                <InfoField
                  label="Hãng sản xuất"
                  value={device.manufacturer ?? "—"}
                />
                <InfoField
                  label="Model"
                  value={device.modelId?.name ?? "—"}
                />
                <InfoField label="Serial Number" value={device.serial ?? "—"} />
                <InfoField
                  label="Nhà cung cấp"
                  value={device.supplierId?.name ?? "—"}
                />
                <InfoField
                  label="Ngày mua"
                  value={formatDate(device.purchasedAt)}
                />
                <InfoField
                  label="Giá mua"
                  value={formatMoney(device.purchasePrice)}
                />
                <InfoField
                  label="Bảo hành đến"
                  value={formatDate(device.warrantyUntil)}
                />
                <InfoField
                  label="Phòng ban"
                  value={device.departmentId?.name ?? "—"}
                />
                <InfoField
                  label="Người sử dụng"
                  value={device.keeperId?.displayName ?? "—"}
                />
                <InfoField
                  label="Kho quản lý"
                  value={device.warehouseId?.name ?? "—"}
                />
                <InfoField
                  label="Vị trí"
                  value={device.locationId?.name ?? "—"}
                />
                <div className="sm:col-span-2 lg:col-span-3">
                  <dt className="text-xs text-[#64748B]">Ghi chú</dt>
                  <dd className="mt-1 text-sm text-[#1E293B]">
                    {device.notes || "—"}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <div className="space-y-5">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Thông số kỹ thuật</CardTitle>
                  <CardDescription>Cấu hình phần cứng / chi tiết</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {specsEntries.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    Chưa cập nhật thông số kỹ thuật.
                  </p>
                ) : (
                  <dl className="divide-y divide-[#E2E8F0] text-sm">
                    {specsEntries.map(([key, value]) => (
                      <div
                        key={key}
                        className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                      >
                        <dt className="text-xs uppercase tracking-wide text-[#64748B]">
                          {key}
                        </dt>
                        <dd className="text-right font-medium text-[#1E293B]">
                          {String(value)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Tài liệu / Hình ảnh đính kèm</CardTitle>
                  <CardDescription>
                    Hóa đơn, biên bản hoặc hình ảnh thiết bị
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {device.attachments.length === 0 ? (
                  <p className="text-xs text-[#64748B]">Chưa có tệp đính kèm.</p>
                ) : (
                  <ul className="space-y-2 text-sm">
                    {device.attachments.map((att, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 rounded-lg border border-[#E2E8F0] p-2.5"
                      >
                        <Paperclip className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
                        <div className="min-w-0 flex-1">
                          {att.url ? (
                            <a
                              href={att.url}
                              target="_blank"
                              rel="noreferrer"
                              className="block truncate font-medium text-[#2563EB] hover:underline"
                            >
                              {att.name}
                            </a>
                          ) : (
                            <p className="truncate font-medium text-[#1E293B]">
                              {att.name}
                            </p>
                          )}
                          {att.note && (
                            <p className="text-xs text-[#64748B]">{att.note}</p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {tab === "edit" && canManage && (
        <div className="space-y-5" id="edit-profile">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Chỉnh sửa hồ sơ thiết bị</CardTitle>
                <CardDescription>
                  Cập nhật thông số kỹ thuật, nhà cung cấp và thông tin bảo hành
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <DeviceForm
                mode="edit"
                initialValues={{
                  assetCode: device.assetCode,
                  name: device.name ?? "",
                  deviceGroup: device.deviceGroup ?? "LAPTOP",
                  deviceTypeId: device.deviceTypeId?._id ?? "",
                  manufacturer: device.manufacturer ?? "",
                  modelId: device.modelId?._id ?? "",
                  serial: device.serial ?? "",
                  techCondition: device.techCondition,
                  supplierId: device.supplierId?._id ?? "",
                warehouseId: device.warehouseId?._id ?? "",
                departmentId: device.departmentId?._id ?? "",
                keeperId: device.keeperId?._id ?? "",
                locationId: device.locationId?._id ?? "",
                usageStatus: device.usageStatus,
                  purchasedAt: device.purchasedAt
                    ? device.purchasedAt.slice(0, 10)
                    : "",
                  purchasePrice:
                    typeof device.purchasePrice === "number"
                      ? String(device.purchasePrice)
                      : "",
                  warrantyUntil: device.warrantyUntil
                    ? device.warrantyUntil.slice(0, 10)
                    : "",
                  notes: device.notes ?? "",
                  specifications: Object.fromEntries(
                    Object.entries(device.specifications ?? {}).map(([k, v]) => [
                      k,
                      String(v ?? ""),
                    ]),
                  ),
                }}
                opts={opts}
                canManageCatalog={canManageCatalog}
                onOptionCreated={addOption}
                onSubmit={saveProfile}
                saving={savingProfile}
                serverError={formError}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Quản lý tệp & hình ảnh đính kèm</CardTitle>
                <CardDescription>
                  Thêm liên kết ảnh chụp, phiếu giao nhận hoặc chứng từ bảo hành
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAttachments([...attachments, { name: "" }])}
              >
                <Plus className="h-4 w-4" />
                Thêm dòng
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {attachments.map((item, index) => (
                <div
                  key={index}
                  className="grid items-end gap-3 rounded-lg border border-[#E2E8F0] bg-slate-50/40 p-3 sm:grid-cols-[1fr_1fr_1fr_auto]"
                >
                  <Input
                    label="Tên tệp / ảnh"
                    value={item.name}
                    placeholder="VD: Hóa đơn VAT"
                    onChange={(e) => {
                      const next = [...attachments];
                      next[index] = { ...item, name: e.target.value };
                      setAttachments(next);
                    }}
                  />
                  <Input
                    label="Đường dẫn URL"
                    value={item.url ?? ""}
                    placeholder="https://..."
                    onChange={(e) => {
                      const next = [...attachments];
                      next[index] = { ...item, url: e.target.value };
                      setAttachments(next);
                    }}
                  />
                  <Input
                    label="Ghi chú"
                    value={item.note ?? ""}
                    onChange={(e) => {
                      const next = [...attachments];
                      next[index] = { ...item, note: e.target.value };
                      setAttachments(next);
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="text-red-600 hover:bg-red-50"
                    onClick={() =>
                      setAttachments(attachments.filter((_, i) => i !== index))
                    }
                    aria-label="Xóa dòng"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <div className="flex justify-end pt-2">
                <Button
                  type="button"
                  loading={savingAttachments}
                  onClick={() => void saveAttachments()}
                >
                  Lưu tệp đính kèm
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "history" && canViewOperationHistory && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Lịch sử sử dụng</CardTitle>
              <CardDescription>
                Các phiếu cấp phát, thu hồi, mượn và chuyển kho liên quan đến {device.assetCode}.
                {hasPermission("repair.view") && " Lịch sử sửa chữa được xem tại tab riêng."}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {operationHistory.length === 0 ? (
              <EmptyState
                className="border-0 py-10"
                title="Thiết bị chưa có lịch sử nghiệp vụ"
              />
            ) : (
              <TableContainer className="border-0 shadow-none">
                <Table className="min-w-[620px]">
                  <TableHeader>
                    <tr>
                      <TableHead>Ngày</TableHead>
                      <TableHead>Thao tác</TableHead>
                      <TableHead>Mã phiếu</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead>Lý do</TableHead>
                    </tr>
                  </TableHeader>
                  <TableBody>
                    {operationHistory.map((item) => (
                      <TableRow key={item._id}>
                        <TableCell>{formatDate(item.operationDate)}</TableCell>
                        <TableCell>
                          {OPERATION_TYPE_LABELS[item.type] ?? item.type}
                        </TableCell>
                        <TableCell className="font-medium">{item.code}</TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {OPERATION_STATUS_LABELS[item.status] ?? item.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-64">
                          <p className="line-clamp-2">{item.reason || "—"}</p>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "repairs" && hasPermission("repair.view") && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Lịch sử sửa chữa & bảo trì</CardTitle>
              <CardDescription>
                Toàn bộ phiếu sửa chữa đã lập cho thiết bị {device.assetCode}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {repairHistory.length === 0 ? (
              <EmptyState
                className="border-0 py-10"
                title="Thiết bị chưa có lịch sử sửa chữa"
              />
            ) : (
              <TableContainer className="border-0 shadow-none">
                <Table className="min-w-[760px]">
                  <TableHeader>
                    <tr>
                      <TableHead>Ngày</TableHead>
                      <TableHead>Mã phiếu</TableHead>
                      <TableHead>Mô tả lỗi</TableHead>
                      <TableHead>Đơn vị xử lý</TableHead>
                      <TableHead className="text-right">Chi phí</TableHead>
                      <TableHead>Kết quả</TableHead>
                      <TableHead>Trạng thái</TableHead>
                    </tr>
                  </TableHeader>
                  <TableBody>
                    {repairHistory.map((repair) => (
                      <TableRow key={repair._id}>
                        <TableCell>{formatDate(repair.repairDate)}</TableCell>
                        <TableCell>
                          <Link
                            href={`/sua-chua?repairId=${repair._id}`}
                            className="font-semibold text-[#2563EB] hover:underline"
                          >
                            {repair.code}
                          </Link>
                        </TableCell>
                        <TableCell className="max-w-56">
                          <p className="line-clamp-2">{repair.issueDescription}</p>
                        </TableCell>
                        <TableCell>
                          {repair.vendor ||
                            REPAIR_TYPE_LABELS[repair.repairType] ||
                            "—"}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatMoney(repair.totalCost)}
                        </TableCell>
                        <TableCell className="max-w-52">
                          <p className="line-clamp-2">{repair.result ?? "—"}</p>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {REPAIR_STATUS_LABELS[repair.status] ?? repair.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "liquidations" && hasPermission("liquidation.view") && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Lịch sử thanh lý</CardTitle>
              <CardDescription>
                Thông tin thanh lý tài sản được lưu giữ để phục vụ kiểm toán
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {liquidationHistory.length === 0 ? (
              <EmptyState
                className="border-0 py-10"
                title="Thiết bị chưa được thanh lý"
              />
            ) : (
              <TableContainer className="border-0 shadow-none">
                <Table>
                  <TableHeader>
                    <tr>
                      <TableHead>Ngày thanh lý</TableHead>
                      <TableHead>Mã phiếu</TableHead>
                      <TableHead>Hình thức</TableHead>
                      <TableHead className="text-right">Giá trị</TableHead>
                      <TableHead>Người thực hiện</TableHead>
                    </tr>
                  </TableHeader>
                  <TableBody>
                    {liquidationHistory.map((item) => {
                      const line = item.lines.find(
                        (value) => value.deviceId?._id === id,
                      );
                      return (
                        <TableRow key={item._id}>
                          <TableCell>
                            {formatDate(item.liquidationDate)}
                          </TableCell>
                          <TableCell>
                            <Link
                              href={`/thanh-ly?liquidationId=${item._id}`}
                              className="font-semibold text-[#2563EB] hover:underline"
                            >
                              {item.code}
                            </Link>
                          </TableCell>
                          <TableCell>
                            {LIQUIDATION_METHOD_LABELS[item.method] ??
                              item.method}
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {formatMoney(
                              line?.liquidationValue ?? item.totalValue,
                            )}
                          </TableCell>
                          <TableCell>
                            {item.completedBy?.displayName ?? "—"}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function InfoField({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div>
      <dt className="text-xs text-[#64748B]">{label}</dt>
      <dd
        className={`mt-1 text-sm ${strong ? "font-semibold text-[#2563EB]" : "font-medium text-[#1E293B]"}`}
      >
        {value}
      </dd>
    </div>
  );
}
