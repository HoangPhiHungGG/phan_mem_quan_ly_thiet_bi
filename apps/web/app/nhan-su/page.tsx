"use client";

import { FormEvent, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Briefcase,
  Building2,
  Edit3,
  Eye,
  Plus,
  RotateCcw,
  Search,
  UserRound,
  UserX,
  Users,
} from "lucide-react";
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
import { apiFetch, apiFetchAllPages } from "@/lib/api";
import {
  USAGE_STATUS_LABELS,
  formatDate,
  getUsageStatusVariant,
  loadCatalogOptions,
  type CatalogOption,
} from "@/lib/catalogs";
import { useDebounce } from "@/lib/hooks";

type Ref = { _id: string; name?: string; displayName?: string; code?: string };
type Employee = {
  _id: string;
  code?: string;
  employeeCode?: string;
  displayName?: string;
  name?: string;
  departmentId?: Ref;
  positionId?: Ref;
  phone?: string;
  email?: string;
  joinedAt?: string;
  status?: "ACTIVE" | "ON_LEAVE" | "RESIGNED";
  note?: string;
  isActive?: boolean;
};
type Department = {
  _id: string;
  code?: string;
  name?: string;
  description?: string;
  managerKeeperId?: Ref;
  isActive?: boolean;
};
type Position = {
  _id: string;
  code?: string;
  name?: string;
  description?: string;
  departmentId?: Ref;
  departmentName?: string;
  isActive?: boolean;
};
type Device = {
  _id: string;
  name?: string;
  assetCode?: string;
  serial?: string;
  modelId?: { name?: string };
  usageStatus?: string;
};
type OperationRow = {
  _id: string;
  code: string;
  type: string;
  status: string;
  operationDate: string;
  receiverKeeperId?: Ref;
  senderKeeperId?: Ref;
  lines: { kind: string; deviceId?: { assetCode?: string; serial?: string } }[];
};

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Đang làm việc",
  ON_LEAVE: "Tạm nghỉ",
  RESIGNED: "Đã nghỉ việc",
};

const STATUS_VARIANT: Record<string, "success" | "warning" | "neutral"> = {
  ACTIVE: "success",
  ON_LEAVE: "warning",
  RESIGNED: "neutral",
};

const OPERATION_LABEL: Record<string, string> = {
  ISSUE: "Cấp phát",
  LOAN: "Mượn/trả",
  TRANSFER: "Điều chuyển",
  RECOVERY: "Thu hồi",
};

function HumanResourcesContent() {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlTab = searchParams.get("tab");
  const initialTab =
    urlTab === "employees" || urlTab === "positions" || urlTab === "departments"
      ? urlTab
      : "departments";

  const [tab, setTab] = useState<"employees" | "departments" | "positions">(
    initialTab,
  );
  const [q, setQ] = useState("");
  const debouncedQ = useDebounce(q, 300);
  const [deptFilter, setDeptFilter] = useState("");
  const [posFilter, setPosFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [depts, setDepts] = useState<Department[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [deptCounts, setDeptCounts] = useState<Record<string, number>>({});
  const [deptDeviceCounts, setDeptDeviceCounts] = useState<Record<string, number>>({});
  const [posCounts, setPosCounts] = useState<Record<string, number>>({});
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<
    null | Employee | Department | Position
  >(null);
  const [detail, setDetail] = useState<Employee | null>(null);
  const [heldDevices, setHeldDevices] = useState<Device[]>([]);
  const [history, setHistory] = useState<OperationRow[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  const [resignConfirm, setResignConfirm] = useState<{
    emp: Employee;
    message: string;
  } | null>(null);
  const [resigning, setResigning] = useState(false);

  const [deptOptions, setDeptOptions] = useState<CatalogOption[]>([]);
  const [posOptions, setPosOptions] = useState<CatalogOption[]>([]);
  const [keeperOptions, setKeeperOptions] = useState<CatalogOption[]>([]);

  // Employee form: positions filtered by selected department
  const [empPosOptions, setEmpPosOptions] = useState<CatalogOption[]>([]);
  const [selectedDeptForEmp, setSelectedDeptForEmp] = useState<string>("");
  const [selectedPosForEmp, setSelectedPosForEmp] = useState<string>("");
  const [empPositionsLoading, setEmpPositionsLoading] = useState(false);
  const [empPositionsError, setEmpPositionsError] = useState("");
  const empPositionsRequest = useRef(0);

  const loadEmployeePositions = useCallback(async (
    departmentId: string,
    existingPositionId = "",
  ) => {
    const requestId = ++empPositionsRequest.current;
    setEmpPositionsError("");
    setEmpPosOptions([]);
    if (!departmentId) {
      setEmpPositionsLoading(false);
      return;
    }
    setEmpPositionsLoading(true);
    try {
      const positions = await apiFetchAllPages<Position>(
        "/api/catalog/positions",
        new URLSearchParams({ departmentId, isActive: "true" }),
      );
      if (requestId !== empPositionsRequest.current) return;
      const options = positions.map((position) => ({
          value: position._id,
          label: position.code
            ? `${position.code} - ${position.name}`
            : position.name ?? "Chức vụ",
        }));
      setEmpPosOptions(options);
      setSelectedPosForEmp(
        options.some((option) => option.value === existingPositionId)
          ? existingPositionId
          : "",
      );
    } catch (error) {
      if (requestId !== empPositionsRequest.current) return;
      setEmpPositionsError(
        error instanceof Error ? error.message : "Không tải được danh sách chức vụ.",
      );
    } finally {
      if (requestId === empPositionsRequest.current)
        setEmpPositionsLoading(false);
    }
  }, []);

  // Position tab: department filter for showing positions per department
  const [posDeptFilter, setPosDeptFilter] = useState("");
  const [posDeptOptions, setPosDeptOptions] = useState<CatalogOption[]>([]);

  const canManage = hasPermission("catalog.manage");
  const canRead = hasPermission("catalog.read");

  useEffect(() => {
    if (urlTab === "departments" || urlTab === "positions" || urlTab === "employees") {
      setTab(urlTab);
    } else if (!urlTab) {
      setTab("employees");
    }
  }, [urlTab]);

  const handleTabChange = (next: string) => {
    const casted = next as "employees" | "departments" | "positions";
    setTab(casted);
    setQ("");
    setPage(1);
    if (casted === "positions") {
      setPosDeptFilter("");
    }
    router.replace(
      `/nhan-su?tab=${casted}`,
    );
  };

  const listUrl = useCallback(() => {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(pageSize),
    });
    if (debouncedQ.trim()) params.set("q", debouncedQ.trim());
    if (tab === "employees") {
      if (deptFilter) params.set("departmentId", deptFilter);
      if (posFilter) params.set("positionId", posFilter);
      if (statusFilter) params.set("status", statusFilter);
    }
    return params;
  }, [debouncedQ, page, pageSize, tab, deptFilter, posFilter, statusFilter]);

  const load = useCallback(async () => {
    if (!canRead) {
      setError("Bạn không có quyền xem dữ liệu nhân sự và phòng ban.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      if (tab === "employees") {
        const result = await apiFetch<{
          data: Employee[];
          meta: { total: number };
        }>(`/api/catalog/keepers?${listUrl().toString()}`);
        setEmployees(result.data);
        setTotal(result.meta.total);
      } else if (tab === "departments") {
        const result = await apiFetchAllPages<Department>(
          "/api/catalog/departments",
          new URLSearchParams({ limit: "100" }),
        );
        setDepts(result);
      } else {
        const deptParams = new URLSearchParams({ limit: "100" });
        if (posDeptFilter) deptParams.set("departmentId", posDeptFilter);
        const result = await apiFetchAllPages<Position>(
          "/api/catalog/positions",
          deptParams,
        );
        setPositions(result);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể tải dữ liệu.");
    } finally {
      setLoading(false);
    }
  }, [tab, listUrl, canRead, posDeptFilter]);

  const loadCounts = useCallback(async () => {
    try {
      const [allKeepers, dashSummary] = await Promise.all([
        apiFetchAllPages<Employee>(
          "/api/catalog/keepers",
          new URLSearchParams({ limit: "100" }),
        ),
        apiFetch<{
          data: { departments?: Array<{ id?: string; count: number }> };
        }>("/api/dashboard/summary").catch(() => null),
      ]);
      const dc: Record<string, number> = {};
      const pc: Record<string, number> = {};
      for (const emp of allKeepers) {
        const d = emp.departmentId?._id ? String(emp.departmentId._id) : null;
        const p = emp.positionId?._id ? String(emp.positionId._id) : null;
        if (d) dc[d] = (dc[d] ?? 0) + 1;
        if (p) pc[p] = (pc[p] ?? 0) + 1;
      }
      setDeptCounts(dc);
      setPosCounts(pc);

      if (dashSummary?.data?.departments) {
        const dvc: Record<string, number> = {};
        for (const row of dashSummary.data.departments) {
          if (row.id) dvc[row.id] = row.count;
        }
        setDeptDeviceCounts(dvc);
      }
    } catch {
      /* counts are best-effort */
    }
  }, []);

  useEffect(() => {
    setPage(1);
  }, [tab, debouncedQ, deptFilter, posFilter, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const refreshReferences = useCallback(async () => {
    const [departments, positions, keepers] = await Promise.all([
      loadCatalogOptions("departments"),
      loadCatalogOptions("positions"),
      loadCatalogOptions("keepers", { status: "ACTIVE" }),
    ]);
    setDeptOptions(departments);
    setPosDeptOptions(departments);
    setPosOptions(positions);
    setKeeperOptions(keepers);
  }, []);

  useEffect(() => {
    void loadCounts();
    void refreshReferences().catch(() => undefined);
  }, [loadCounts, refreshReferences]);

  const submitForm = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");
    const form = new FormData(e.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    setSaving(true);
    try {
      if (tab === "employees") {
        const body = {
          name: value("fullName"),
          email: value("email") || undefined,
          phone: value("phone") || undefined,
          joinedAt: value("joinedAt") || undefined,
          status: value("status") || "ACTIVE",
          departmentId: value("departmentId") || undefined,
          positionId: value("positionId") || (editing ? null : undefined),
          note: value("note") || undefined,
        };
        if (editing) {
          await apiFetch(`/api/catalog/keepers/${(editing as Employee)._id}`, {
            method: "PATCH",
            body: JSON.stringify(body),
          });
          toast.success("Đã cập nhật thông tin nhân viên");
        } else {
          await apiFetch("/api/catalog/keepers", {
            method: "POST",
            body: JSON.stringify(body),
          });
          toast.success("Đã thêm nhân viên mới");
        }
      } else if (tab === "departments") {
        const body = {
          name: value("name"),
          managerKeeperId: value("managerKeeperId") || undefined,
          description: value("description") || undefined,
        };
        if (editing) {
          await apiFetch(
            `/api/catalog/departments/${(editing as Department)._id}`,
            {
              method: "PATCH",
              body: JSON.stringify(body),
            },
          );
          toast.success("Đã cập nhật thông tin phòng ban");
        } else {
          await apiFetch("/api/catalog/departments", {
            method: "POST",
            body: JSON.stringify(body),
          });
          toast.success("Đã thêm phòng ban mới");
        }
      } else {
        const body = {
          name: value("name"),
          description: value("description") || undefined,
          departmentId: value("departmentId") || undefined,
          isActive: value("isActive") !== "false",
        };
        if (editing) {
          await apiFetch(
            `/api/catalog/positions/${(editing as Position)._id}`,
            {
              method: "PATCH",
              body: JSON.stringify(body),
            },
          );
          toast.success("Đã cập nhật chức vụ");
        } else {
          await apiFetch("/api/catalog/positions", {
            method: "POST",
            body: JSON.stringify(body),
          });
          toast.success("Đã thêm chức vụ mới");
        }
      }
      setShowForm(false);
      setEditing(null);
      await load();
      await loadCounts();
      await refreshReferences();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Lưu không thành công.");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (item: { _id: string }, current: boolean) => {
    const type =
      tab === "departments"
        ? "departments"
        : tab === "positions"
          ? "positions"
          : "keepers";
    try {
      await apiFetch(`/api/catalog/${type}/${item._id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !current }),
      });
      toast.success(current ? "Đã ngừng kích hoạt" : "Đã kích hoạt lại");
      await load();
      await loadCounts();
      await refreshReferences();
    } catch (e) {
      toast.error(
        "Thao tác thất bại",
        e instanceof Error ? e.message : "Vui lòng thử lại.",
      );
    }
  };

  const prepareMarkResigned = async (emp: Employee) => {
    let held: Device[] = [];
    try {
      const deviceResult = await apiFetch<{ data: Device[] }>(
        `/api/devices?keeperId=${emp._id}&limit=100`,
      );
      held = deviceResult.data;
    } catch {
      /* ignore */
    }
    const names = held
      .map((d) => d.assetCode)
      .filter(Boolean)
      .join(", ");
    const message =
      held.length > 0
        ? `Nhân viên hiện đang giữ ${held.length} thiết bị${names ? ` (${names})` : ""}. Bạn nên thu hồi thiết bị trước khi chuyển trạng thái nghỉ việc.`
        : `Xác nhận đánh dấu nhân viên ${emp.displayName ?? emp.name} đã nghỉ việc?`;
    setResignConfirm({ emp, message });
  };

  const confirmMarkResigned = async () => {
    if (!resignConfirm) return;
    setResigning(true);
    try {
      await apiFetch(`/api/catalog/keepers/${resignConfirm.emp._id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "RESIGNED" }),
      });
      toast.success("Đã cập nhật trạng thái nghỉ việc");
      setResignConfirm(null);
      await load();
      await loadCounts();
      await refreshReferences();
    } catch (e) {
      toast.error(
        "Thao tác thất bại",
        e instanceof Error ? e.message : "Vui lòng thử lại.",
      );
    } finally {
      setResigning(false);
    }
  };

  const openEdit = (item: Employee | Department | Position) => {
    setFormError("");
    // Reset employee-specific state before loading new item
    if (tab === "employees") {
      setSelectedDeptForEmp("");
      setSelectedPosForEmp("");
      setEmpPositionsError("");
      void loadEmployeePositions("");
    }
    setEditing(item);
    setShowForm(true);
    // When editing an employee, pre-load positions for their department
    if (tab === "employees" && (item as Employee).departmentId?._id) {
      const deptId = String((item as Employee).departmentId?._id ?? "");
      if (!deptId) return;
      setSelectedDeptForEmp(deptId);
      void loadEmployeePositions(
        deptId,
        String((item as Employee).positionId?._id ?? ""),
      );
    }
  };

  const openDetail = async (emp: Employee) => {
    setDetail(emp);
    setDetailLoading(true);
    setHeldDevices([]);
    setHistory([]);
    try {
      const deviceResult = await apiFetch<{ data: Device[] }>(
        `/api/devices?keeperId=${emp._id}&limit=100`,
      );
      setHeldDevices(deviceResult.data);
    } catch {
      /* ignore */
    }
    try {
      const ops = await apiFetchAllPages<OperationRow>(
        "/api/operations",
        new URLSearchParams({ limit: "100" }),
      );
      const filtered = ops.filter(
        (o) =>
          String(o.receiverKeeperId?._id ?? "") === emp._id ||
          String(o.senderKeeperId?._id ?? "") === emp._id,
      );
      setHistory(filtered);
    } catch {
      /* ignore */
    } finally {
      setDetailLoading(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const employeeCode = (emp: Employee) => emp.employeeCode || emp.code || "—";
  const employeeName = (emp: Employee) => emp.displayName || emp.name || "—";

  const filteredDepts = useMemo(
    () =>
      depts.filter((d) =>
        debouncedQ.trim()
          ? d.code?.toLowerCase().includes(debouncedQ.trim().toLowerCase()) ||
            d.name?.toLowerCase().includes(debouncedQ.trim().toLowerCase())
          : true,
      ),
    [depts, debouncedQ],
  );

  const filteredPositions = useMemo(
    () => {
      const visible = positions.filter((p) =>
        debouncedQ.trim()
          ? p.code?.toLowerCase().includes(debouncedQ.trim().toLowerCase()) ||
            p.name?.toLowerCase().includes(debouncedQ.trim().toLowerCase())
          : true,
      );
      const sequence = (code?: string) => {
        const digits = code?.match(/(\d+)$/)?.[1];
        return digits ? Number(digits) : Number.POSITIVE_INFINITY;
      };
      return visible.sort(
        (a, b) =>
          sequence(a.code) - sequence(b.code) ||
          (a.code ?? "").localeCompare(b.code ?? "") ||
          a._id.localeCompare(b._id),
      );
    },
    [positions, debouncedQ],
  );

  const hasEmpFilters = Boolean(q.trim() || deptFilter || posFilter || statusFilter);

  return (
    <div className="space-y-5">
      <PageHeader
        title={
          tab === "departments"
            ? "Quản lý phòng ban"
            : tab === "employees"
              ? "Quản lý nhân viên"
              : "Quản lý chức vụ"
        }
        description="Quản lý đồng bộ cơ cấu phòng ban, nhân viên và chức vụ trong tổ chức."
        actions={
          canManage && (
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setFormError("");
                if (tab === "employees") {
                  setSelectedDeptForEmp("");
                  setSelectedPosForEmp("");
                  setEmpPositionsError("");
                  void loadEmployeePositions("");
                }
                setShowForm(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Thêm{" "}
              {tab === "employees"
                ? "nhân viên"
                : tab === "departments"
                  ? "phòng ban"
                  : "chức vụ"}
            </Button>
          )
        }
      />

      <Tabs
        value={tab}
        onChange={handleTabChange}
        items={[
          {
            key: "departments",
            label: "Phòng ban",
            icon: <Building2 className="h-4 w-4" />,
          },
          {
            key: "employees",
            label: "Nhân viên",
            icon: <UserRound className="h-4 w-4" />,
          },
          {
            key: "positions",
            label: "Chức vụ",
            icon: <Briefcase className="h-4 w-4" />,
          },
        ]}
      />

      {/* Bộ lọc */}
      <Card>
        <CardContent className="p-4">
          {tab === "employees" ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-[#64748B]">
                  <span className="mb-1.5 block">Tìm kiếm nhân viên</span>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                    <input
                      type="search"
                      placeholder="Mã NV, họ tên, email..."
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white pl-9 pr-3 text-sm text-[#1E293B] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                    />
                  </div>
                </label>
              </div>
              <Select
                label="Phòng ban"
                placeholder="Tất cả phòng ban"
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                options={deptOptions}
              />
              <Select
                label="Chức vụ"
                placeholder="Tất cả chức vụ"
                value={posFilter}
                onChange={(e) => setPosFilter(e.target.value)}
                options={posOptions}
              />
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Select
                    label="Trạng thái"
                    placeholder="Tất cả"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    options={[
                      { value: "ACTIVE", label: "Đang làm việc" },
                      { value: "ON_LEAVE", label: "Tạm nghỉ" },
                      { value: "RESIGNED", label: "Đã nghỉ việc" },
                    ]}
                  />
                </div>
                {hasEmpFilters && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setQ("");
                      setDeptFilter("");
                      setPosFilter("");
                      setStatusFilter("");
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="max-w-sm">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  type="search"
                  placeholder={
                    tab === "departments"
                      ? "Tìm mã hoặc tên phòng ban..."
                      : "Tìm mã hoặc tên chức vụ..."
                  }
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white pl-9 pr-3 text-sm text-[#1E293B] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                />
              </div>
              {tab === "positions" && (
                <Select
                  label="Lọc theo phòng ban"
                  placeholder="Tất cả phòng ban"
                  value={posDeptFilter}
                  onChange={(e) => setPosDeptFilter(e.target.value)}
                  options={posDeptOptions}
                  className="mt-3"
                />
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : error ? (
        <ErrorState
          title="Không thể tải dữ liệu"
          description={error}
          onRetry={() => void load()}
        />
      ) : tab === "employees" ? (
        employees.length === 0 ? (
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title="Không tìm thấy nhân viên"
            description="Thử thay đổi bộ lọc hoặc thêm nhân viên mới."
          />
        ) : (
          <div className="space-y-3">
            <TableContainer>
              <Table className="min-w-[920px]">
                <TableHeader>
                  <tr>
                    <TableHead>Mã NV</TableHead>
                    <TableHead>Họ và tên</TableHead>
                    <TableHead>Phòng ban</TableHead>
                    <TableHead>Chức vụ</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Điện thoại</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </tr>
                </TableHeader>
                <TableBody>
                  {employees.map((emp) => (
                    <TableRow key={emp._id}>
                      <TableCell className="font-semibold text-[#2563EB]">
                        {employeeCode(emp)}
                      </TableCell>
                      <TableCell className="font-medium text-[#1E293B]">
                        {employeeName(emp)}
                      </TableCell>
                      <TableCell>{emp.departmentId?.name ?? "—"}</TableCell>
                      <TableCell>{emp.positionId?.name ?? "—"}</TableCell>
                      <TableCell className="text-xs text-[#475569]">
                        {emp.email ?? "—"}
                      </TableCell>
                      <TableCell className="text-xs text-[#475569]">
                        {emp.phone ?? "—"}
                      </TableCell>
                      <TableCell>
                        <Badge
                          dot
                          variant={STATUS_VARIANT[emp.status ?? ""] ?? "neutral"}
                        >
                          {STATUS_LABEL[emp.status ?? ""] ?? "—"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void openDetail(emp)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Chi tiết
                          </Button>
                          {canManage && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openEdit(emp)}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {canManage && emp.status !== "RESIGNED" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-amber-700 hover:bg-amber-50"
                              onClick={() => void prepareMarkResigned(emp)}
                              title="Đánh dấu nghỉ việc"
                            >
                              <UserX className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            <Pagination
              page={page}
              totalPages={totalPages}
              total={total}
              limit={pageSize}
              onLimitChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
              onChange={setPage}
            />
          </div>
        )
      ) : tab === "departments" ? (
        filteredDepts.length === 0 ? (
          <EmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="Chưa có phòng ban nào"
          />
        ) : (
          <TableContainer>
            <Table className="min-w-[780px]">
              <TableHeader>
                <tr>
                  <TableHead>Mã phòng ban</TableHead>
                  <TableHead>Tên phòng ban</TableHead>
                  <TableHead>Người phụ trách</TableHead>
                  <TableHead className="text-right">Số nhân viên</TableHead>
                  <TableHead className="text-right">Số thiết bị</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  {canManage && <TableHead className="text-right">Thao tác</TableHead>}
                </tr>
              </TableHeader>
              <TableBody>
                {filteredDepts.map((d) => (
                  <TableRow key={d._id}>
                    <TableCell className="font-semibold text-[#2563EB]">
                      {d.code ?? "—"}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-[#1E293B]">{d.name}</p>
                      {d.description && (
                        <p className="text-xs text-[#64748B]">{d.description}</p>
                      )}
                    </TableCell>
                    <TableCell>{d.managerKeeperId?.displayName ?? "—"}</TableCell>
                    <TableCell className="text-right font-semibold">
                      {deptCounts[d._id] ?? 0}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={`/thiet-bi?departmentId=${d._id}`}
                        className="font-semibold text-[#2563EB] hover:underline"
                      >
                        {deptDeviceCounts[d._id] ?? 0}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge dot variant={d.isActive ? "success" : "neutral"}>
                        {d.isActive ? "Hoạt động" : "Ngừng hoạt động"}
                      </Badge>
                    </TableCell>
                    {canManage && (
                      <TableCell className="text-right">
                        <div className="inline-flex gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEdit(d)}
                          >
                            Sửa
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void toggleActive(d, !!d.isActive)}
                          >
                            {d.isActive ? "Ngừng SD" : "Kích hoạt"}
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )
      ) : filteredPositions.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="h-6 w-6" />}
          title="Chưa có chức vụ nào"
        />
      ) : (
        <TableContainer>
          <Table className="min-w-[700px]">
            <TableHeader>
              <tr>
                <TableHead>Mã chức vụ</TableHead>
                <TableHead>Tên chức vụ</TableHead>
                <TableHead>Phòng ban</TableHead>
                <TableHead>Mô tả</TableHead>
                <TableHead className="text-right">Số nhân viên</TableHead>
                <TableHead>Trạng thái</TableHead>
                {canManage && <TableHead className="text-right">Thao tác</TableHead>}
              </tr>
            </TableHeader>
            <TableBody>
              {filteredPositions.map((p) => (
                <TableRow key={p._id}>
                  <TableCell className="font-semibold text-[#2563EB]">
                    {p.code ?? "—"}
                  </TableCell>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell className="text-xs text-[#64748B]">
                    {p.departmentName ?? p.departmentId?.name ?? "—"}
                  </TableCell>
                  <TableCell className="text-xs text-[#64748B]">
                    {p.description ?? "—"}
                  </TableCell>
                  <TableCell className="text-right font-semibold">
                    {posCounts[p._id] ?? 0}
                  </TableCell>
                  <TableCell>
                    <Badge dot variant={p.isActive ? "success" : "neutral"}>
                      {p.isActive ? "Hoạt động" : "Ngừng hoạt động"}
                    </Badge>
                  </TableCell>
                  {canManage && (
                    <TableCell className="text-right">
                      <div className="inline-flex gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEdit(p)}
                        >
                          Sửa
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void toggleActive(p, !!p.isActive)}
                        >
                          {p.isActive ? "Ngừng SD" : "Kích hoạt"}
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Modal thêm/sửa */}
      <Dialog
        open={showForm}
        key={`form-${editing?._id ?? "add"}-${tab}`}
        onOpenChange={(open) => {
          setShowForm(open);
          if (!open) setEditing(null);
        }}
        title={`${editing ? "Cập nhật" : "Thêm mới"} ${
          tab === "employees"
            ? "nhân viên"
            : tab === "departments"
              ? "phòng ban"
              : "chức vụ"
        }`}
      >
        <form onSubmit={submitForm} className="grid gap-4 sm:grid-cols-2">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 sm:col-span-2">
              {formError}
            </div>
          )}

          {tab === "employees" && (
            <>
              <div className="rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-2 sm:col-span-2">
                <p className="text-xs font-medium text-slate-600">Mã nhân viên</p>
                <p className="mt-0.5 text-sm font-semibold text-blue-700">
                  {editing
                    ? employeeCode(editing as Employee)
                    : "Tự động cấp theo thứ tự NV001, NV002, NV003... khi lưu"}
                </p>
              </div>
              <Input
                defaultValue={(editing as Employee)?.displayName ?? ""}
                name="fullName"
                label="Họ và tên *"
                required
              />
              <Select
                label="Phòng ban *"
                required
                placeholder="Chọn phòng ban"
                defaultValue={(editing as Employee)?.departmentId?._id ?? ""}
                name="departmentId"
                options={deptOptions}
                onChange={(event) => {
                  const deptVal = event.currentTarget.value;
                  setSelectedDeptForEmp(deptVal);
                  setSelectedPosForEmp("");
                  void loadEmployeePositions(deptVal);
                }}
              />
              <Select
                label="Chức vụ"
                placeholder={
                  selectedDeptForEmp
                    ? "Chọn chức vụ của phòng ban đã chọn"
                    : "Chọn phòng ban trước"
                }
                value={selectedPosForEmp}
                onChange={(e) => setSelectedPosForEmp(e.currentTarget.value)}
                name="positionId"
                options={empPosOptions}
                disabled={!selectedDeptForEmp || empPositionsLoading || !!empPositionsError || empPosOptions.length === 0}
              />
              {selectedDeptForEmp && empPositionsLoading && (
                <p className="text-xs text-slate-500 sm:col-span-2">Đang tải chức vụ...</p>
              )}
              {selectedDeptForEmp && empPositionsError && (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 sm:col-span-2">
                  <span>{empPositionsError}</span>
                  <Button type="button" size="sm" variant="outline" onClick={() => void loadEmployeePositions(selectedDeptForEmp)}>
                    Thử tải lại
                  </Button>
                </div>
              )}
              {selectedDeptForEmp && !empPositionsLoading && !empPositionsError && empPosOptions.length === 0 && (
                <p className="text-xs text-amber-700 sm:col-span-2">
                  Phòng ban này chưa có chức vụ. Vui lòng thêm chức vụ trước.
                </p>
              )}
              <Input
                defaultValue={(editing as Employee)?.email ?? ""}
                name="email"
                label="Email"
                type="email"
              />
              <Input
                defaultValue={(editing as Employee)?.phone ?? ""}
                name="phone"
                label="Số điện thoại"
              />
              <Input
                defaultValue={
                  (editing as Employee)?.joinedAt
                    ? ((editing as Employee)?.joinedAt ?? "").slice(0, 10)
                    : ""
                }
                name="joinedAt"
                label="Ngày vào làm"
                type="date"
              />
              <Select
                label="Trạng thái *"
                defaultValue={(editing as Employee)?.status ?? "ACTIVE"}
                name="status"
                options={[
                  { value: "ACTIVE", label: "Đang làm việc" },
                  { value: "ON_LEAVE", label: "Tạm nghỉ" },
                  { value: "RESIGNED", label: "Đã nghỉ việc" },
                ]}
              />
              <Textarea
                defaultValue={(editing as Employee)?.note ?? ""}
                name="note"
                label="Ghi chú"
                wrapperClassName="sm:col-span-2"
              />
            </>
          )}

          {tab === "departments" && (
            <>
              <Input
                defaultValue={(editing as Department)?.name ?? ""}
                name="name"
                label="Tên phòng ban *"
                required
              />
              <Select
                label="Người phụ trách"
                placeholder="Chọn người phụ trách"
                defaultValue={(editing as Department)?.managerKeeperId?._id ?? ""}
                name="managerKeeperId"
                options={keeperOptions}
              />
              <Textarea
                defaultValue={(editing as Department)?.description ?? ""}
                name="description"
                label="Mô tả"
                wrapperClassName="sm:col-span-2"
              />
            </>
          )}

          {tab === "positions" && (
            <>
              <Input
                defaultValue={(editing as Position)?.code ?? ""}
                name="code"
                label="Mã chức vụ *"
                readOnly
                hint={editing ? "Mã chức vụ không thể thay đổi" : "Mã được hệ thống tự sinh khi lưu"}
              />
              <Select
                label="Trạng thái *"
                defaultValue={(editing as Position)?.isActive === false ? "false" : "true"}
                name="isActive"
                options={[
                  { value: "true", label: "Hoạt động" },
                  { value: "false", label: "Ngừng hoạt động" },
                ]}
              />
              <Select
                label="Phòng ban *"
                required
                placeholder="Chọn phòng ban"
                defaultValue={(editing as Position)?.departmentId?._id ?? ""}
                name="departmentId"
                options={posDeptOptions}
                wrapperClassName="sm:col-span-2"
              />
              <Input
                defaultValue={(editing as Position)?.name ?? ""}
                name="name"
                label="Tên chức vụ *"
                required
                wrapperClassName="sm:col-span-2"
              />
              <Textarea
                defaultValue={(editing as Position)?.description ?? ""}
                name="description"
                label="Mô tả"
                wrapperClassName="sm:col-span-2"
              />
            </>
          )}

          <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4 sm:col-span-2">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => {
                setShowForm(false);
                setEditing(null);
              }}
            >
              Hủy
            </Button>
            <Button type="submit" loading={saving}>
              Lưu thông tin
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Dialog chi tiết nhân viên & thiết bị đang sử dụng */}
      <Dialog
        open={!!detail}
        onOpenChange={(v) => {
          if (!v) setDetail(null);
        }}
        title={`Hồ sơ nhân viên · ${detail ? employeeCode(detail) : ""}`}
        description={detail ? employeeName(detail) : undefined}
        className="max-w-4xl"
      >
        {detail && (
          <div className="space-y-6">
            <dl className="grid gap-4 rounded-xl border border-[#E2E8F0] bg-slate-50/50 p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {[
                ["Mã nhân viên", employeeCode(detail)],
                ["Họ và tên", employeeName(detail)],
                ["Phòng ban", detail.departmentId?.name ?? "—"],
                ["Chức vụ", detail.positionId?.name ?? "—"],
                ["Email", detail.email ?? "—"],
                ["Điện thoại", detail.phone ?? "—"],
                ["Trạng thái", STATUS_LABEL[detail.status ?? ""] ?? "—"],
                [
                  "Ngày vào làm",
                  detail.joinedAt ? formatDate(detail.joinedAt) : "—",
                ],
                ["Ghi chú", detail.note ?? "—"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-[#64748B]">{k}</dt>
                  <dd className="mt-0.5 font-medium text-[#1E293B]">{v}</dd>
                </div>
              ))}
            </dl>

            <div>
              <h3 className="mb-2.5 text-sm font-semibold text-[#1E293B]">
                Thiết bị đang sử dụng ({heldDevices.length})
              </h3>
              {detailLoading ? (
                <TableSkeleton rows={3} cols={4} />
              ) : heldDevices.length ? (
                <TableContainer>
                  <Table>
                    <TableHeader>
                      <tr>
                        <TableHead>Mã thiết bị</TableHead>
                        <TableHead>Tên / Model</TableHead>
                        <TableHead>Serial</TableHead>
                        <TableHead>Trạng thái</TableHead>
                      </tr>
                    </TableHeader>
                    <TableBody>
                      {heldDevices.map((d) => (
                        <TableRow key={d._id}>
                          <TableCell>
                            <Link
                              href={`/thiet-bi/${d._id}`}
                              className="font-semibold text-[#2563EB] hover:underline"
                            >
                              {d.assetCode ?? "—"}
                            </Link>
                          </TableCell>
                          <TableCell>
                            {d.name ?? d.modelId?.name ?? "—"}
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {d.serial ?? "—"}
                          </TableCell>
                          <TableCell>
                            <Badge
                              dot
                              variant={getUsageStatusVariant(d.usageStatus)}
                            >
                              {USAGE_STATUS_LABELS[d.usageStatus ?? ""] ??
                                d.usageStatus ??
                                "—"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <p className="rounded-xl border border-dashed border-[#E2E8F0] p-5 text-center text-xs text-[#64748B]">
                  Nhân viên hiện chưa được bàn giao thiết bị nào.
                </p>
              )}
            </div>

            <div>
              <h3 className="mb-2.5 text-sm font-semibold text-[#1E293B]">
                Lịch sử cấp phát / thu hồi ({history.length})
              </h3>
              {detailLoading ? (
                <TableSkeleton rows={3} cols={5} />
              ) : history.length ? (
                <TableContainer>
                  <Table>
                    <TableHeader>
                      <tr>
                        <TableHead>Ngày</TableHead>
                        <TableHead>Nghiệp vụ</TableHead>
                        <TableHead>Mã phiếu</TableHead>
                        <TableHead>Thiết bị</TableHead>
                        <TableHead>Trạng thái</TableHead>
                      </tr>
                    </TableHeader>
                    <TableBody>
                      {history.map((o) => (
                        <TableRow key={o._id}>
                          <TableCell>{formatDate(o.operationDate)}</TableCell>
                          <TableCell>
                            {OPERATION_LABEL[o.type] ?? o.type}
                          </TableCell>
                          <TableCell className="font-semibold text-[#2563EB]">
                            {o.code}
                          </TableCell>
                          <TableCell className="text-xs text-[#475569]">
                            {o.lines
                              .slice(0, 2)
                              .map((l) => l.deviceId?.assetCode ?? l.kind)
                              .join(", ") || "—"}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                o.status === "COMPLETED" ? "success" : "warning"
                              }
                            >
                              {o.status === "COMPLETED"
                                ? "Hoàn tất"
                                : o.status === "DRAFT"
                                  ? "Nháp"
                                  : o.status}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <p className="rounded-xl border border-dashed border-[#E2E8F0] p-5 text-center text-xs text-[#64748B]">
                  Chưa có lịch sử bàn giao thiết bị.
                </p>
              )}
            </div>
          </div>
        )}
      </Dialog>

      <ConfirmDialog
        open={Boolean(resignConfirm)}
        onOpenChange={(open) => {
          if (!open) setResignConfirm(null);
        }}
        title="Xác nhận nhân viên nghỉ việc"
        description={resignConfirm?.message ?? ""}
        confirmLabel="Xác nhận nghỉ việc"
        destructive
        loading={resigning}
        onConfirm={confirmMarkResigned}
      />
    </div>
  );
}

export default function HumanResourcesPage() {
  return (
    <Suspense fallback={<TableSkeleton rows={6} cols={6} />}>
      <HumanResourcesContent />
    </Suspense>
  );
}
