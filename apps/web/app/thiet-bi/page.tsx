"use client";

import Link from "next/link";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  Download,
  ArrowLeftRight,
  Edit3,
  Eye,
  FileSpreadsheet,
  History,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Search,
  Send,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { ExcelImportDialog } from "@/components/equipment/excel-import-dialog";
import {
  DeviceForm,
  type DeviceFormValues,
} from "@/components/equipment/device-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { DropdownItem, DropdownMenu } from "@/components/ui/dropdown";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { TableSkeleton } from "@/components/ui/skeleton";
import {
  SortableTableHead,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { apiFetch, apiFetchAllPages } from "@/lib/api";
import {
  DEVICE_GROUPS,
  DEVICE_GROUP_LABELS,
  DEVICE_TYPE_LABELS,
  FILTERABLE_USAGE_STATUSES,
  USAGE_STATUS_LABELS,
  formatDate,
  getUsageStatusVariant,
  loadCatalogOptions,
  type CatalogOption,
} from "@/lib/catalogs";
import { exportExcel } from "@/lib/excel";
import { useDebounce } from "@/lib/hooks";

type DeviceRow = {
  _id: string;
  name?: string;
  assetCode: string;
  serial?: string;
  deviceGroup?: string;
  manufacturer?: string;
  deviceTypeId?: { _id: string; name: string } | null;
  modelId?: { _id: string; name: string } | null;
  departmentId?: { _id: string; name: string } | null;
  warehouseId?: { _id: string; name: string } | null;
  keeperId?: { _id: string; displayName: string } | null;
  purchasedAt?: string;
  warrantyUntil?: string;
  techCondition: string;
  usageStatus: string;
  isActive?: boolean;
};

type ListResult = {
  data: DeviceRow[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};

const EMPTY: Record<string, CatalogOption[]> = {};

function getWarrantyBadge(warrantyUntil?: string) {
  if (!warrantyUntil) {
    return <span className="text-xs text-[#94A3B8]">—</span>;
  }
  const target = new Date(warrantyUntil);
  if (Number.isNaN(target.getTime())) {
    return <span className="text-xs text-[#94A3B8]">—</span>;
  }
  const diffDays = Math.ceil(
    (target.getTime() - Date.now()) / (1000 * 60 * 60 * 24),
  );
  const label = formatDate(warrantyUntil);
  if (diffDays < 0) {
    return (
      <div className="space-y-0.5">
        <span className="block text-xs text-[#64748B]">{label}</span>
        <Badge variant="neutral">Hết bảo hành</Badge>
      </div>
    );
  }
  if (diffDays <= 30) {
    return (
      <div className="space-y-0.5">
        <span className="block text-xs font-medium text-amber-700">
          {label}
        </span>
        <Badge variant="warning">Còn {diffDays} ngày</Badge>
      </div>
    );
  }
  return <span className="text-xs text-[#475569]">{label}</span>;
}

function DeviceListContent() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const searchParams = useSearchParams();

  const [rows, setRows] = useState<DeviceRow[]>([]);
  const [meta, setMeta] = useState<ListResult["meta"] | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");

  const [q, setQ] = useState(() => searchParams.get("q") ?? "");
  const debouncedQ = useDebounce(q, 300);
  const [deviceGroup, setDeviceGroup] = useState(
    () => searchParams.get("deviceGroup") ?? "",
  );
  const [usageStatus, setUsageStatus] = useState(
    () => searchParams.get("usageStatus") ?? "",
  );
  const [techCondition, setTechCondition] = useState(
    () => searchParams.get("techCondition") ?? "",
  );
  const [departmentId, setDepartmentId] = useState(
    () => searchParams.get("departmentId") ?? "",
  );
  const [keeperId, setKeeperId] = useState(
    () => searchParams.get("keeperId") ?? "",
  );
  const [warrantyStatus, setWarrantyStatus] = useState(
    () => searchParams.get("warrantyStatus") ?? "",
  );

  const [sortBy, setSortBy] = useState("createdAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [showCreate, setShowCreate] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [savingCreate, setSavingCreate] = useState(false);
  const [createError, setCreateError] = useState("");
  const [deletingTarget, setDeletingTarget] = useState<DeviceRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const createRequestInFlight = useRef(false);

  const [opts, setOpts] = useState<Record<string, CatalogOption[]>>(EMPTY);

  const canManage = hasPermission("devices.manage");
  const canOperate = hasPermission("operations.manage");
  const canViewOperationHistory = hasPermission("operations.read");
  const canViewRepairHistory = hasPermission("repair.view");
  const canImport = hasPermission("devices.import");
  const canManageCatalog = hasPermission("catalog.manage");

  useEffect(() => {
    const paramQ = searchParams.get("q");
    if (paramQ !== null && paramQ !== q) {
      setQ(paramQ);
      setPage(1);
    }
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  function addOption(key: string, option: CatalogOption) {
    setOpts((current) => ({
      ...current,
      [key]: [...(current[key] ?? []), option].sort((a, b) =>
        a.label.localeCompare(b.label, "vi"),
      ),
    }));
  }

  const buildFilterParams = useCallback(() => {
    const params = new URLSearchParams();
    if (debouncedQ.trim()) params.set("q", debouncedQ.trim());
    if (deviceGroup) params.set("deviceGroup", deviceGroup);
    if (usageStatus) params.set("usageStatus", usageStatus);
    if (techCondition) params.set("techCondition", techCondition);
    if (departmentId) params.set("departmentId", departmentId);
    if (keeperId) params.set("keeperId", keeperId);
    if (warrantyStatus) params.set("warrantyStatus", warrantyStatus);
    if (sortBy) params.set("sortBy", sortBy);
    if (sortDir) params.set("sortDir", sortDir);
    return params;
  }, [
    debouncedQ,
    deviceGroup,
    usageStatus,
    techCondition,
    departmentId,
    keeperId,
    warrantyStatus,
    sortBy,
    sortDir,
  ]);

  const load = useCallback(() => {
    if (!hasPermission("devices.read")) {
      setErrorMessage("Bạn chưa được cấp quyền xem danh sách thiết bị.");
      setState("error");
      return;
    }
    setState("loading");
    const params = buildFilterParams();
    params.set("page", String(page));
    params.set("limit", String(limit));

    apiFetch<ListResult>(`/api/devices?${params.toString()}`)
      .then((result) => {
        setRows(result.data);
        setMeta(result.meta);
        setState("ready");
      })
      .catch((reason) => {
        setErrorMessage(
          reason instanceof Error
            ? reason.message
            : "Không thể tải danh sách thiết bị.",
        );
        setState("error");
      });
  }, [hasPermission, buildFilterParams, page, limit]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    Promise.all([
      loadCatalogOptions("device-types"),
      loadCatalogOptions("device-models"),
      loadCatalogOptions("suppliers"),
      loadCatalogOptions("departments"),
      loadCatalogOptions("warehouses"),
      loadCatalogOptions("keepers"),
    ])
      .then(
        ([
          deviceTypes,
          models,
          suppliers,
          departments,
          warehouses,
          keepers,
        ]) =>
          setOpts({
            deviceTypes,
            models,
            suppliers,
            departments,
            warehouses,
            keepers,
          }),
      )
      .catch(() => undefined);
  }, []);

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        q.trim() ||
          deviceGroup ||
          usageStatus ||
          techCondition ||
          departmentId ||
          keeperId ||
          warrantyStatus,
      ),
    [
      q,
      deviceGroup,
      usageStatus,
      techCondition,
      departmentId,
      keeperId,
      warrantyStatus,
    ],
  );

  function resetFilters() {
    setQ("");
    setDeviceGroup("");
    setUsageStatus("");
    setTechCondition("");
    setDepartmentId("");
    setKeeperId("");
    setWarrantyStatus("");
    setPage(1);
  }

  function handleSort(column: string) {
    if (sortBy === column) {
      setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(column);
      setSortDir("asc");
    }
    setPage(1);
  }

  async function handleCreateDevice(values: DeviceFormValues) {
    if (createRequestInFlight.current) return;
    createRequestInFlight.current = true;
    setCreateError("");
    setSavingCreate(true);
    try {
      const cleanedSpecs = Object.fromEntries(
        Object.entries(values.specifications)
          .map(([k, v]) => [k, v.trim()])
          .filter(([, v]) => Boolean(v)),
      );
      await apiFetch("/api/devices", {
        method: "POST",
        body: JSON.stringify({
          assetCode: values.assetCode.trim(),
          name: values.name.trim() || undefined,
          deviceGroup: values.deviceGroup,
          deviceTypeId: values.deviceTypeId,
          manufacturer: values.manufacturer.trim() || undefined,
          techCondition: values.techCondition,
          supplierId: values.supplierId || undefined,
          purchasedAt: values.purchasedAt || undefined,
          purchasePrice: values.purchasePrice.trim()
            ? Number(values.purchasePrice)
            : undefined,
          warrantyUntil: values.warrantyUntil || undefined,
          warehouseId: values.warehouseId,
          initialReceiptNote: values.initialReceiptNote.trim() || undefined,
          notes: values.notes.trim() || undefined,
          specifications: Object.keys(cleanedSpecs).length
            ? cleanedSpecs
            : undefined,
        }),
      });
      toast.success(
        "Đã thêm thiết bị mới",
        `Mã thiết bị ${values.assetCode.trim().toUpperCase()} đã được nhập kho.`,
      );
      setShowCreate(false);
      setPage(1);
      load();
    } catch (error) {
      const code =
        error instanceof Error
          ? (error as Error & { code?: string }).code
          : undefined;
      if (code === "DEVICE_CODE_EXISTS") {
        setCreateError(
          `Mã thiết bị ${values.assetCode.trim().toUpperCase()} đã tồn tại. Hãy nhập mã khác hoặc mở hồ sơ thiết bị hiện có.`,
        );
        return;
      }
      setCreateError(
        code === "DEVICE_CODE_EXISTS"
          ? "Mã thiết bị đã tồn tại trong hệ thống."
          : code === "DEVICE_SERIAL_EXISTS"
            ? "Serial Number đã tồn tại trong hệ thống."
            : error instanceof Error
              ? error.message
              : "Không thể tạo hồ sơ thiết bị.",
      );
    } finally {
      createRequestInFlight.current = false;
      setSavingCreate(false);
    }
  }

  async function confirmDeleteDevice() {
    if (!deletingTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/devices/${deletingTarget._id}`, {
        method: "DELETE",
      });
      toast.success(
        "Đã xóa thiết bị",
        `Thiết bị ${deletingTarget.assetCode} đã được ngừng sử dụng và ẩn khỏi danh sách.`,
      );
      setDeletingTarget(null);
      load();
    } catch (error) {
      toast.error(
        "Không thể xóa thiết bị",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      setDeleting(false);
    }
  }

  async function downloadExcel() {
    setExporting(true);
    try {
      const params = buildFilterParams();
      const devices = await apiFetchAllPages<DeviceRow>(
        "/api/devices",
        params,
      );
      await exportExcel("Danh_sach_thiet_bi_IT", [
        {
          name: "Thiết bị IT",
          rows: devices.map((row, index) => ({
            STT: index + 1,
            "Mã thiết bị": row.assetCode,
            "Tên thiết bị": row.name ?? row.modelId?.name ?? "",
            "Nhóm thiết bị":
              DEVICE_GROUP_LABELS[row.deviceGroup ?? ""] ??
              row.deviceGroup ??
              "",
            "Hãng / Model": [row.manufacturer, row.modelId?.name]
              .filter(Boolean)
              .join(" · "),
            "Serial Number": row.serial ?? "",
            "Người sử dụng": row.keeperId?.displayName ?? "",
            "Phòng ban": row.departmentId?.name ?? "",
            "Ngày mua": formatDate(row.purchasedAt),
            "Bảo hành đến": formatDate(row.warrantyUntil),
            "Tình trạng kỹ thuật":
              DEVICE_TYPE_LABELS[row.techCondition] ?? row.techCondition,
            "Trạng thái":
              USAGE_STATUS_LABELS[row.usageStatus] ?? row.usageStatus,
          })),
        },
      ]);
      toast.success("Xuất Excel thành công", `Đã xuất ${devices.length} thiết bị.`);
    } catch (error) {
      toast.error(
        "Xuất Excel thất bại",
        error instanceof Error ? error.message : "Vui lòng thử lại.",
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quản lý thiết bị"
        description="Danh mục tài sản IT tập trung: mã thiết bị, thông số kỹ thuật, bảo hành và người sử dụng"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={exporting}
              onClick={() => void downloadExcel()}
            >
              <Download className="h-4 w-4" />
              Xuất Excel
            </Button>
            {canImport && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowImport(true)}
              >
                <FileSpreadsheet className="h-4 w-4" />
                Import Excel
              </Button>
            )}
            {canManage && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setCreateError("");
                  setShowCreate(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Thêm thiết bị
              </Button>
            )}
          </div>
        }
      />

      {/* Thanh tìm kiếm & bộ lọc */}
      <Card>
        <CardContent className="p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <div className="sm:col-span-2 lg:col-span-2">
              <label className="block text-xs font-medium text-[#64748B]">
                <span className="mb-1.5 block">
                  Tìm theo mã thiết bị, tên, Serial
                </span>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    type="search"
                    value={q}
                    onChange={(e) => {
                      setQ(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Nhập mã TB, tên thiết bị, serial..."
                    className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white pl-9 pr-3 text-sm text-[#1E293B] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                  />
                </div>
              </label>
            </div>

            <Select
              label="Nhóm thiết bị"
              value={deviceGroup}
              onChange={(e) => {
                setDeviceGroup(e.target.value);
                setPage(1);
              }}
              placeholder="Tất cả 7 nhóm"
              options={DEVICE_GROUPS.map((g) => ({
                value: g,
                label: DEVICE_GROUP_LABELS[g] ?? g,
              }))}
            />

            <Select
              label="Trạng thái"
              value={usageStatus}
              onChange={(e) => {
                setUsageStatus(e.target.value);
                setPage(1);
              }}
              placeholder="Tất cả trạng thái"
              options={FILTERABLE_USAGE_STATUSES}
            />

            <Select
              label="Phòng ban"
              value={departmentId}
              onChange={(e) => {
                setDepartmentId(e.target.value);
                setPage(1);
              }}
              placeholder="Tất cả phòng ban"
              options={opts.departments ?? []}
            />

            <Select
              label="Người sử dụng"
              value={keeperId}
              onChange={(e) => {
                setKeeperId(e.target.value);
                setPage(1);
              }}
              placeholder="Tất cả nhân viên"
              options={opts.keepers ?? []}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Lọc theo tình trạng bảo hành"
                value={warrantyStatus}
                onChange={(e) => {
                  setWarrantyStatus(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs text-[#1E293B] focus:border-[#2563EB] focus:outline-none"
              >
                <option value="">Bảo hành: Tất cả</option>
                <option value="expiring">Sắp hết hạn (30 ngày)</option>
                <option value="expired">Đã hết bảo hành</option>
              </select>

              <select
                aria-label="Lọc theo tình trạng kỹ thuật"
                value={techCondition}
                onChange={(e) => {
                  setTechCondition(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs text-[#1E293B] focus:border-[#2563EB] focus:outline-none"
              >
                <option value="">Kỹ thuật: Tất cả</option>
                {Object.entries(DEVICE_TYPE_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="text-xs text-[#64748B]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Xóa bộ lọc
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Bảng dữ liệu */}
      {state === "loading" ? (
        <TableSkeleton rows={8} cols={8} />
      ) : state === "error" ? (
        <ErrorState
          title="Không thể tải danh sách thiết bị"
          description={errorMessage}
          onRetry={load}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Không tìm thấy thiết bị phù hợp"
          description={
            hasActiveFilters
              ? "Thử thay đổi từ khóa tìm kiếm hoặc xóa bộ lọc đang áp dụng."
              : "Chưa có thiết bị nào được ghi nhận trong hệ thống."
          }
          action={
            hasActiveFilters
              ? { label: "Xóa bộ lọc", onClick: resetFilters }
              : canManage
                ? { label: "Thêm thiết bị đầu tiên", onClick: () => setShowCreate(true) }
                : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          <TableContainer>
            <Table className="min-w-[1180px]">
              <TableHeader>
                <tr>
                  <TableHead className="w-12 text-center">STT</TableHead>
                  <SortableTableHead
                    label="Mã thiết bị"
                    active={sortBy === "assetCode"}
                    direction={sortDir}
                    onSort={() => handleSort("assetCode")}
                  />
                  <SortableTableHead
                    label="Tên thiết bị"
                    active={sortBy === "name"}
                    direction={sortDir}
                    onSort={() => handleSort("name")}
                  />
                  <SortableTableHead
                    label="Nhóm thiết bị"
                    active={sortBy === "deviceGroup"}
                    direction={sortDir}
                    onSort={() => handleSort("deviceGroup")}
                  />
                  <TableHead>Hãng / Model</TableHead>
                  <TableHead>Người sử dụng</TableHead>
                  <TableHead>Phòng ban</TableHead>
                  <SortableTableHead
                    label="Ngày mua"
                    active={sortBy === "purchasedAt"}
                    direction={sortDir}
                    onSort={() => handleSort("purchasedAt")}
                  />
                  <SortableTableHead
                    label="Bảo hành"
                    active={sortBy === "warrantyUntil"}
                    direction={sortDir}
                    onSort={() => handleSort("warrantyUntil")}
                  />
                  <SortableTableHead
                    label="Trạng thái"
                    active={sortBy === "usageStatus"}
                    direction={sortDir}
                    onSort={() => handleSort("usageStatus")}
                  />
                  <TableHead className="w-16 text-right">Thao tác</TableHead>
                </tr>
              </TableHeader>
              <TableBody>
                {rows.map((row, idx) => {
                  const stt = ((meta?.page ?? 1) - 1) * limit + idx + 1;
                  const active = row.isActive !== false;
                  const inUse = ["DANG_SU_DUNG", "IN_USE", "LENT"].includes(
                    row.usageStatus,
                  );
                  const inRepair = ["DANG_SUA_CHUA", "REPAIRING"].includes(
                    row.usageStatus,
                  );
                  const unused = row.usageStatus === "CHUA_SU_DUNG" || row.usageStatus === "IN_STOCK";
                  const terminal = ["THANH_LY", "DISPOSED"].includes(
                    row.usageStatus,
                  );
                  const canDelete =
                    canManage && active && !inUse && !inRepair && !terminal;
                  const canMoveOrAssign =
                    canOperate &&
                    unused &&
                    active &&
                    Boolean(row.warehouseId?._id) &&
                    row.techCondition !== "BROKEN";
                  const brandModel = [row.manufacturer, row.modelId?.name]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <TableRow key={row._id}>
                      <TableCell className="text-center text-xs text-[#64748B]">
                        {stt}
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/thiet-bi/${row._id}`}
                          className="font-semibold text-[#2563EB] hover:underline"
                        >
                          {row.assetCode}
                        </Link>
                      </TableCell>
                      <TableCell className="max-w-[200px]">
                        <p className="truncate font-medium text-[#1E293B]">
                          {row.name || row.modelId?.name || row.deviceTypeId?.name || "—"}
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {DEVICE_GROUP_LABELS[row.deviceGroup ?? ""] ??
                            row.deviceTypeId?.name ??
                            "—"}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-[170px]">
                        <span className="block truncate text-xs text-[#475569]">
                          {brandModel || "—"}
                        </span>
                      </TableCell>
                      <TableCell>
                        {row.keeperId?.displayName ? (
                          <span className="font-medium text-[#1E293B]">
                            {row.keeperId.displayName}
                          </span>
                        ) : (
                          <span className="text-xs text-[#94A3B8]">
                            Chưa bàn giao
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-[#475569]">
                        {row.departmentId?.name ?? "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-[#475569]">
                        {formatDate(row.purchasedAt)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {getWarrantyBadge(row.warrantyUntil)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          dot
                          variant={getUsageStatusVariant(row.usageStatus)}
                        >
                          {USAGE_STATUS_LABELS[row.usageStatus] ??
                            row.usageStatus}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu
                          trigger={({ toggle, open, ref }) => (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={toggle}
                              ref={ref}
                              aria-expanded={open}
                              aria-haspopup="menu"
                              aria-label={`Thao tác với ${row.assetCode}`}
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          )}
                        >
                          {(close) => (
                            <>
                              <Link
                                href={`/thiet-bi/${row._id}`}
                                onClick={close}
                                className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-[#1E293B] hover:bg-slate-100"
                              >
                                <Eye className="h-4 w-4 text-[#64748B]" />
                                Xem chi tiết
                              </Link>
                              {canManage && active && !inRepair && !terminal && (
                                <Link
                                  href={`/thiet-bi/${row._id}#edit-profile`}
                                  onClick={close}
                                  className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-[#1E293B] hover:bg-slate-100"
                                >
                                  <Edit3 className="h-4 w-4 text-[#64748B]" />
                                  Chỉnh sửa
                                </Link>
                              )}
                              {canMoveOrAssign && (
                                <>
                                  <Link
                                    href={`/cap-phat?deviceId=${row._id}&warehouseId=${row.warehouseId?._id ?? ""}`}
                                    onClick={close}
                                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-[#1E293B] hover:bg-slate-100"
                                  >
                                    <Send className="h-4 w-4 text-[#64748B]" />
                                    Cấp phát
                                  </Link>
                                  <Link
                                    href={`/dieu-chuyen?deviceId=${row._id}&warehouseId=${row.warehouseId?._id ?? ""}`}
                                    onClick={close}
                                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-[#1E293B] hover:bg-slate-100"
                                  >
                                    <ArrowLeftRight className="h-4 w-4 text-[#64748B]" />
                                    Chuyển kho
                                  </Link>
                                </>
                              )}
                              {canOperate && inUse && active && (
                                <Link
                                  href={`/thu-hoi?deviceId=${row._id}`}
                                  onClick={close}
                                  className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-[#1E293B] hover:bg-slate-100"
                                >
                                  <RotateCcw className="h-4 w-4 text-[#64748B]" />
                                  Thu hồi
                                </Link>
                              )}
                              {(canViewOperationHistory || canViewRepairHistory) && (
                                <Link
                                  href={`/thiet-bi/${row._id}${inRepair && canViewRepairHistory ? "#repairs" : canViewOperationHistory ? "#history" : "#repairs"}`}
                                  onClick={close}
                                  className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-[#1E293B] hover:bg-slate-100"
                                >
                                  <History className="h-4 w-4 text-[#64748B]" />
                                  {inRepair && canViewRepairHistory
                                    ? "Theo dõi sửa chữa"
                                    : "Lịch sử"}
                                </Link>
                              )}
                              {canDelete && (
                                <DropdownItem
                                  destructive
                                  icon={<Trash2 className="h-4 w-4" />}
                                  onClick={() => {
                                    close();
                                    setDeletingTarget(row);
                                  }}
                                >
                                  Xóa
                                </DropdownItem>
                              )}
                            </>
                          )}
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>

          <Pagination
            page={meta?.page ?? 1}
            totalPages={meta?.totalPages ?? 1}
            total={meta?.total}
            limit={limit}
            onLimitChange={(nextLimit) => {
              setLimit(nextLimit);
              setPage(1);
            }}
            onChange={setPage}
          />
        </div>
      )}

      {/* Modal Thêm thiết bị */}
      <Dialog
        open={showCreate}
        onOpenChange={setShowCreate}
        title="Thêm thiết bị IT mới"
        description="Điền đầy đủ thông tin thiết bị theo từng nhóm mục bên dưới"
        className="max-w-4xl"
      >
        <DeviceForm
          mode="create"
          initialValues={{}}
          opts={opts}
          canManageCatalog={canManageCatalog}
          onOptionCreated={addOption}
          onSubmit={handleCreateDevice}
          onCancel={() => setShowCreate(false)}
          saving={savingCreate}
          serverError={createError}
        />
      </Dialog>

      {/* Modal Import Excel */}
      <ExcelImportDialog
        kind="DEVICE"
        open={showImport}
        onOpenChange={setShowImport}
        onCompleted={() => {
          setPage(1);
          load();
        }}
      />

      {/* Modal Xác nhận xóa */}
      <ConfirmDialog
        open={Boolean(deletingTarget)}
        onOpenChange={(open) => {
          if (!open) setDeletingTarget(null);
        }}
        title="Xác nhận xóa thiết bị"
        description={`Xóa mềm thiết bị ${deletingTarget?.assetCode ?? ""}${deletingTarget?.name ? ` — ${deletingTarget.name}` : ""} khỏi danh sách? Lịch sử cấp phát, thu hồi và sửa chữa sẽ được giữ nguyên.`}
        confirmLabel="Xác nhận xóa"
        destructive
        loading={deleting}
        onConfirm={confirmDeleteDevice}
      />
    </div>
  );
}

export default function DeviceListPage() {
  return (
    <Suspense fallback={<TableSkeleton rows={8} cols={8} />}>
      <DeviceListContent />
    </Suspense>
  );
}
