"use client";

import { LoanPage } from "./loan-page";
import { IssuePage } from "./issue-page";
import { RecoveryPage } from "./recovery-page";
import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  Eye,
  Loader2,
  Plus,
  Printer,
  Truck,
  User,
  ClipboardList,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import { apiFetch } from "@/lib/api";
import {
  loadCatalogOptions,
  type CatalogOption,
  formatDate,
} from "@/lib/catalogs";

type Kind = "ISSUE" | "LOAN" | "TRANSFER" | "RECOVERY";
type Ref = { _id: string; name?: string; displayName?: string; code?: string };
type Device = { _id: string; assetCode: string; serial?: string; modelId?: { code?: string; name?: string } };
type OperationLine = {
  kind: string;
  quantity: number;
  deviceId?: Device | string;
  partId?: Ref | string;
  deviceName?: string;
  assetCode?: string;
  serial?: string;
  handoverCondition?: string;
  note?: string;
  modelId?: { code?: string; name?: string };
};
type Row = {
  _id: string;
  code: string;
  type: Kind;
  status: string;
  operationDate: string;
  dueDate?: string;
  reason: string;
  note?: string;
  sourceWarehouseId?: Ref;
  destinationWarehouseId?: Ref;
  sourceLocationId?: Ref;
  destinationLocationId?: Ref;
  receiverKeeperId?: Ref;
  receiverDepartmentId?: Ref;
  senderKeeperId?: Ref;
  createdBy?: Ref;
  dispatchedBy?: Ref;
  receivedBy?: Ref;
  closedBy?: Ref;
  updatedBy?: Ref;
  createdAt?: string;
  updatedAt?: string;
  dispatchedAt?: string;
  receivedAt?: string;
  closedAt?: string;
  completedAt?: string;
  completedBy?: Ref;
  lines: OperationLine[];
};
const LABEL: Record<Kind, string> = {
  ISSUE: "Cấp phát",
  LOAN: "Mượn/trả",
  TRANSFER: "Điều chuyển",
  RECOVERY: "Thu hồi",
};
const STATUS: Record<string, string> = {
  DRAFT: "Nháp",
  IN_TRANSIT: "Đang vận chuyển",
  PARTIAL: "Trả một phần",
  COMPLETED: "Hoàn tất",
  REJECTED: "Từ chối",
};

export function OperationPage({ type }: { type: Kind }) {
  return type === "ISSUE" ? (
    <IssuePage />
  ) : type === "LOAN" ? (
    <LoanPage />
  ) : type === "RECOVERY" ? (
    <RecoveryPage />
  ) : (
    <LegacyOperationPage key={type} type={type} />
  );
}

function LegacyOperationPage({ type }: { type: Kind }) {
  const { hasPermission } = useAuth();
  const [requestedDeviceId, setRequestedDeviceId] = useState("");
  const [requestedWarehouseId, setRequestedWarehouseId] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [warehouses, setWarehouses] = useState<CatalogOption[]>([]);
  const [keepers, setKeepers] = useState<CatalogOption[]>([]);
  const [departments, setDepartments] = useState<CatalogOption[]>([]);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<Row | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const canManage = hasPermission("operations.manage");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setRequestedDeviceId(params.get("deviceId") ?? "");
    setRequestedWarehouseId(params.get("warehouseId") ?? "");
  }, []);
  useEffect(() => {
    if (type !== "TRANSFER" || !canManage || !requestedDeviceId) return;
    setShow(true);
    void apiFetch<{ data: Device }>(`/api/devices/${requestedDeviceId}`)
      .then(({ data }) =>
        setDevices((current) =>
          current.some((item) => item._id === data._id)
            ? current
            : [...current, data],
        ),
      )
      .catch((reason: unknown) =>
        setError(
          reason instanceof Error
            ? reason.message
            : "Không thể tải thiết bị để chuyển kho.",
        ),
      );
  }, [canManage, requestedDeviceId, type]);
  const load = useCallback(async () => {
    try {
      setLoading(true);
      const result = await apiFetch<{ data: Row[] }>(
        `/api/operations?type=${type}&limit=100`,
      );
      setRows(result.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể tải dữ liệu.");
    } finally {
      setLoading(false);
    }
  }, [type]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    void Promise.all([
      apiFetch<{ data: Device[] }>(
        "/api/devices?available=true&limit=100",
      ),
      loadCatalogOptions("warehouses"),
      loadCatalogOptions("keepers"),
      loadCatalogOptions("departments"),
    ])
      .then(
        ([
          deviceResult,
          warehouseResult,
          keeperResult,
          departmentResult,
        ]) => {
          setDevices((current) => {
            const merged = new Map(current.map((item) => [item._id, item]));
            for (const item of deviceResult.data) merged.set(item._id, item);
            return [...merged.values()];
          });
          setWarehouses(warehouseResult);
          setKeepers(keeperResult);
          setDepartments(departmentResult);
        },
      )
      .catch(() => undefined);
  }, []);
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (name: string) =>
      String(form.get(name) ?? "").trim() || undefined;
    const selectedId = get("itemId");
    setError("");
    try {
      await apiFetch("/api/operations", {
        method: "POST",
        headers: { "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({
          code: get("code"),
          type,
          operationDate: get("operationDate"),
          sourceWarehouseId: get("sourceWarehouseId"),
          destinationWarehouseId: get("destinationWarehouseId"),
          receiverKeeperId: get("receiverKeeperId"),
          receiverDepartmentId: get("receiverDepartmentId"),
          senderKeeperId:
            type === "RECOVERY" ? get("senderKeeperId") : undefined,
          dueDate: type === "LOAN" ? get("dueDate") : undefined,
          reason: get("reason"),
          lines: [
            {
              kind: "DEVICE",
              deviceId: selectedId,
              quantity: 1,
              handoverCondition: get("condition") ?? "GOOD",
            },
          ],
        }),
      });
      setShow(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể tạo phiếu.");
    }
  }
  async function action(row: Row, action: "complete" | "receive" | "reject") {
    try {
      const body =
        action === "reject"
          ? { reason: window.prompt("Lý do từ chối nhận:") }
          : undefined;
      if (action === "reject" && !body?.reason) return;
      await apiFetch(`/api/operations/${row._id}/${action}`, {
        method: "PATCH",
        body: body ? JSON.stringify(body) : undefined,
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể cập nhật chứng từ.");
    }
  }
  async function fetchDetail(id: string): Promise<Row> {
    const result = await apiFetch<{ data: Row }>(`/api/operations/${id}`);
    return result.data;
  }
  async function openDetail(row: Row) {
    setError("");
    setDetailLoading(true);
    try {
      const fresh = await fetchDetail(row._id);
      setDetail(fresh);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể tải chi tiết phiếu.");
    } finally {
      setDetailLoading(false);
    }
  }
  function escapeHtml(value: unknown): string {
    return String(value ?? "")
      .replace(/[&<>\"']/g, (char) => {
        const map: Record<string, string> = {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        };
        return map[char] ?? char;
      });
  }
  function formatLineDevice(line: OperationLine): string {
    if (line.deviceId && typeof line.deviceId === "object") {
      return [
        line.deviceId.assetCode,
        line.deviceId.serial ? `· ${line.deviceId.serial}` : null,
        line.deviceId.modelId?.name,
      ]
        .filter(Boolean)
        .join(" ");
    }
    return line.assetCode || line.deviceName || "Thiết bị";
  }
  function formatLineSerial(line: OperationLine): string {
    if (line.deviceId && typeof line.deviceId === "object") {
      return line.deviceId.serial ?? "";
    }
    return line.serial ?? "";
  }
  function formatCondition(value?: string): string {
    const labels: Record<string, string> = {
      GOOD: "Tốt",
      DEGRADED: "Suy giảm",
      BROKEN: "Hỏng",
    };
    return labels[value ?? ""] || value || "—";
  }
  function timestamp(value?: string): string {
    if (!value) return "—";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleString("vi-VN");
  }
  function print(row: Row) {
    const popup = window.open("", "_blank");
    if (!popup) {
      setError(
        "Trình duyệt đã chặn cửa sổ in. Hãy cho phép cửa sổ bật lên.",
      );
      return;
    }
    popup.opener = null;
    popup.document.title = `Phiếu ${row.code}`;
    // Viết trang loading ngay vào popup để tránh bị trình duyệt chặn
    popup.document.write(
      `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Đang tải phiếu ${row.code}</title><style>body{font-family:Arial,sans-serif;text-align:center;padding-top:50px;font-size:16px;color:#334155} .spinner{display:inline-block;width:40px;height:40px;border:4px solid #e2e8f0;border-top:4px solid #2563eb;border-radius:50%;animation:spin 1s linear infinite;margin:0 auto 16px}@keyframes spin{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}</style></head><body><div class="spinner"></div><div>Đang tải phiếu điều chuyển…</div></body></html>`,
    );
    popup.document.close();
    setError("");
    setDetailLoading(true);
    void fetchDetail(row._id).then((fresh) => {
      const e = escapeHtml;
      const statusLabel = STATUS[fresh.status] || fresh.status;
      const linesHtml = fresh.lines
        .map(
          (line, index) => `
          <tr>
            <td>${index + 1}</td>
            <td>${e(formatLineDevice(line))}</td>
            <td>${e(line.deviceId && typeof line.deviceId === "object" ? line.deviceId.modelId?.name ?? "" : "")}</td>
            <td>${e(formatLineSerial(line))}</td>
            <td>${e(line.assetCode ?? line.deviceName ?? "")}</td>
            <td>${line.quantity}</td>
            <td>${e(formatCondition(line.handoverCondition))}</td>
            <td>${e(line.note ?? "")}</td>
          </tr>
        `,
        )
        .join("");
      const css = `* { box-sizing: border-box; } body { font-family: "Arial", "Times New Roman", serif; font-size: 12px; color: #000; margin: 0; padding: 20px; line-height: 1.4; } @page { size: A4 portrait; margin: 15mm 15mm 15mm 15mm; } @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } .no-print { display: none !important; } table { page-break-inside: auto; } tr { page-break-inside: avoid; } .header, .section-title { page-break-after: avoid; } } .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 12px; margin-bottom: 20px; } .header .unit { font-size: 16px; font-weight: bold; text-transform: uppercase; } .header .doc-type { font-size: 20px; font-weight: bold; margin-top: 8px; text-transform: uppercase; } .header .doc-code { font-size: 13px; font-weight: bold; margin-top: 4px; } .header .doc-date { font-size: 12px; margin-top: 4px; } .section-title { font-size: 13px; font-weight: bold; margin: 18px 0 6px 0; border-bottom: 1px solid #000; padding-bottom: 3px; } .info-grid { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 12px; } .info-grid td { padding: 4px 6px; border: 1px solid #999; vertical-align: top; } .info-grid td.label { width: 30%; background: #f0f0f0; font-weight: bold; } table.device-list { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 11px; } table.device-list th { background: #e0e0e0; border: 1px solid #000; padding: 5px 4px; text-align: left; font-size: 11px; } table.device-list td { border: 1px solid #000; padding: 5px 4px; vertical-align: top; } .sign-block { margin-top: 30px; width: 100%; } .sign-row { display: flex; justify-content: space-between; margin-top: 45px; } .sign-col { width: 30%; text-align: center; } .sign-line { border-top: 1px solid #000; padding-top: 4px; font-size: 11px; margin-top: 6px; } .note-box { border: 1px solid #000; padding: 8px; margin-top: 12px; font-size: 12px; white-space: pre-wrap; }`;
      const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${e(fresh.code)}</title><style>${css}</style></head><body>
<div class="header">
  <div class="unit">${e("CÔNG TY TNHH PHẦN MỀM QUẢN LÝ THIẾT BỊ")}</div>
  <div class="doc-type">PHIẾU ĐIỀU CHUYỂN THIẾT BỊ</div>
  <div class="doc-code">Mã phiếu: ${e(fresh.code)}</div>
  <div class="doc-date">Ngày lập: ${e(formatDate(fresh.operationDate))}</div>
</div>
<div class="section-title">I. Thông tin phiếu điều chuyển</div>
<table class="info-grid">
  <tr><td class="label">Mã phiếu</td><td>${e(fresh.code)}</td></tr>
  <tr><td class="label">Ngày điều chuyển</td><td>${e(formatDate(fresh.operationDate))}</td></tr>
  <tr><td class="label">Nơi đi</td><td>${e(fresh.sourceWarehouseId?.name ?? "—")}</td></tr>
  <tr><td class="label">Nơi đến</td><td>${e(fresh.destinationWarehouseId?.name ?? "—")}</td></tr>
  <tr><td class="label">Người tạo phiếu</td><td>${e(fresh.createdBy?.displayName ?? "—")}</td></tr>
  <tr><td class="label">Ngày tạo phiếu</td><td>${e(timestamp(fresh.createdAt))}</td></tr>
  <tr><td class="label">Trạng thái phiếu</td><td>${e(statusLabel)}</td></tr>
  <tr><td class="label">Ghi chú</td><td>${e(fresh.note ?? "—")}</td></tr>
</table>
<div class="section-title">II. Danh sách thiết bị điều chuyển</div>
<table class="device-list">
  <thead>
    <tr>
      <th style="width:5%">STT</th>
      <th style="width:18%">Mã thiết bị</th>
      <th style="width:18%">Tên thiết bị / Loại</th>
      <th style="width:15%">Serial Number</th>
      <th style="width:12%">Mã tài sản</th>
      <th style="width:8%">Số lượng</th>
      <th style="width:12%">Tình trạng</th>
      <th style="width:12%">Ghi chú</th>
    </tr>
  </thead>
  <tbody>${linesHtml}</tbody>
</table>
<div class="section-title">III. Thông tin bàn giao</div>
<table class="info-grid">
  <tr><td class="label">Người bàn giao</td><td>${e(fresh.dispatchedBy?.displayName ?? fresh.senderKeeperId?.displayName ?? "—")}</td></tr>
  <tr><td class="label">Người tiếp nhận</td><td>${e(fresh.receivedBy?.displayName ?? fresh.receiverKeeperId?.displayName ?? "—")}</td></tr>
  <tr><td class="label">Đại diện bộ phận</td><td>${e(fresh.receiverDepartmentId?.name ?? "—")}</td></tr>
  <tr><td class="label">Thời gian bàn giao</td><td>${e(timestamp(fresh.dispatchedAt ?? fresh.operationDate))}</td></tr>
  <tr><td class="label">Ghi chú bàn giao</td><td>${e(fresh.note ?? "—")}</td></tr>
</table>
<div class="note-box"><strong>Lý do:</strong> ${e(fresh.reason)}</div>
<div class="sign-block">
  <div class="sign-row">
    <div class="sign-col">
      <div class="sign-line">Người lập phiếu<br/>(Ký, ghi rõ họ tên)</div>
    </div>
    <div class="sign-col">
      <div class="sign-line">Người bàn giao<br/>(Ký, ghi rõ họ tên)</div>
    </div>
    <div class="sign-col">
      <div class="sign-line">Người tiếp nhận<br/>(Ký, ghi rõ họ tên)</div>
    </div>
  </div>
</div>
<script>window.print();</script>
</body></html>`;
      popup.document.write(html);
      popup.document.close();
      popup.focus();
    })
    .catch((e) => {
      popup.close();
      setError(e instanceof Error ? e.message : "Không thể in phiếu.");
    })
    .finally(() => {
      setDetailLoading(false);
    });
  }
  const sourceRequired = type !== "RECOVERY";
  const destinationRequired =
    type === "TRANSFER" || type === "RECOVERY" || type === "LOAN";
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">{LABEL[type]}</h2>
          <p className="text-sm text-muted-foreground">
            Tạo phiếu, giao nhận và lưu biên bản bàn giao.
          </p>
        </div>
        {canManage && (
          <Button onClick={() => setShow((value) => !value)}>
            <Plus /> Tạo phiếu
          </Button>
        )}
      </div>
      {error && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}
      {show && (
        <form
          onSubmit={create}
          className="grid gap-3 rounded-lg border bg-card p-4 md:grid-cols-2"
        >
          <Input
            name="code"
            label="Mã phiếu *"
            required
            placeholder={`${type}-YYYYMMDD-001`}
          />
          <Input
            name="operationDate"
            label="Ngày *"
            type="date"
            required
            defaultValue={new Date().toISOString().slice(0, 10)}
          />
          {sourceRequired && (
            <Select
              key={`${requestedWarehouseId}-${warehouses.length}`}
              name="sourceWarehouseId"
              label={type === "TRANSFER" ? "Nơi đi *" : "Kho xuất *"}
              required
              options={warehouses}
              defaultValue={requestedWarehouseId}
              placeholder="Chọn kho"
            />
          )}
          {destinationRequired && (
            <Select
              name="destinationWarehouseId"
              label={type === "TRANSFER" ? "Nơi đến *" : "Kho nhận *"}
              required={destinationRequired}
              options={warehouses}
              placeholder="Chọn kho"
            />
          )}
          {(type === "ISSUE" || type === "LOAN") && (
            <Select
              name="receiverKeeperId"
              label="Người nhận *"
              required
              options={keepers}
              placeholder="Chọn người nhận"
            />
          )}
          {type === "RECOVERY" && (
            <Select
              name="senderKeeperId"
              label="Người bàn giao"
              options={keepers}
              placeholder="Chọn người đang giữ"
            />
          )}
          {(type === "ISSUE" || type === "LOAN") && (
            <Select
              name="receiverDepartmentId"
              label="Bộ phận nhận"
              options={departments}
              placeholder="Chọn bộ phận"
            />
          )}
          {type === "LOAN" && (
            <Input name="dueDate" label="Hạn trả *" type="date" required />
          )}
          <Select
            key={`${requestedDeviceId}-${devices.length}`}
            name="itemId"
            label="Thiết bị *"
            required
            defaultValue={requestedDeviceId}
            options={devices.map((item) => ({
              value: item._id,
              label: `${item.assetCode}${item.serial ? ` · ${item.serial}` : ""}`,
            }))}
            placeholder="Chọn thiết bị"
          />
          <Select
            name="condition"
            label="Tình trạng khi giao/nhận"
            options={[
              { value: "GOOD", label: "Tốt" },
              { value: "DEGRADED", label: "Giảm chất lượng" },
              { value: "BROKEN", label: "Hỏng" },
            ]}
          />
          <Textarea
            name="reason"
            label="Lý do *"
            required
            className="md:col-span-2"
          />
          <div className="flex gap-2 md:col-span-2">
            <Button type="submit">Lưu</Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShow(false)}
            >
              Hủy
            </Button>
          </div>
        </form>
      )}
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left">
            <tr>
              <th className="p-3">Mã phiếu</th>
              <th className="p-3">Ngày</th>
              <th className="p-3">Nơi đi</th>
              <th className="p-3">Nơi đến</th>
              <th className="p-3">Số lượng</th>
              <th className="p-3">Người tạo</th>
              <th className="p-3">Trạng thái</th>
              <th className="p-3">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="p-6" colSpan={8}>
                  <Loader2 className="animate-spin" />
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td className="p-6 text-muted-foreground" colSpan={8}>
                  Chưa có chứng từ.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr className="border-t" key={row._id}>
                  <td className="p-3 font-medium">{row.code}</td>
                  <td className="p-3">
                    {new Date(row.operationDate).toLocaleDateString("vi-VN")}
                  </td>
                  <td className="p-3">{row.sourceWarehouseId?.name ?? "—"}</td>
                  <td className="p-3">
                    {row.destinationWarehouseId?.name ?? "—"}
                  </td>
                  <td className="p-3">
                    {row.lines.reduce((sum, line) => sum + line.quantity, 0)}
                  </td>
                  <td className="p-3">
                    {(row as Row & { createdBy?: { displayName?: string } })
                      .createdBy?.displayName ?? "—"}
                  </td>
                  <td className="p-3">{STATUS[row.status] ?? row.status}</td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={detailLoading}
                        onClick={() => void openDetail(row)}
                      >
                        <Eye /> Xem chi tiết
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => print(row)}
                      >
                        <Printer /> In
                      </Button>
                      {canManage && row.status === "DRAFT" && (
                        <Button
                          size="sm"
                          onClick={() => action(row, "complete")}
                        >
                          {type === "TRANSFER"
                            ? "Hoàn tất điều chuyển"
                            : "Hoàn tất"}
                        </Button>
                      )}
                      {canManage && row.status === "DRAFT" && (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={async () => {
                            if (
                              !window.confirm(
                                "Bạn có chắc chắn muốn xóa phiếu này?",
                              )
                            )
                              return;
                            await apiFetch(`/api/operations/${row._id}`, {
                              method: "DELETE",
                            });
                            await load();
                          }}
                        >
                          Xóa
                        </Button>
                      )}
                      {canManage && row.status === "IN_TRANSIT" && (
                        <>
                          <Button
                            size="sm"
                            onClick={() => action(row, "receive")}
                          >
                            Xác nhận nhận
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => action(row, "reject")}
                          >
                            Từ chối
                          </Button>
                        </>
                      )}
                      {canManage &&
                        type === "LOAN" &&
                        (row.status === "COMPLETED" ||
                          row.status === "PARTIAL") && (
                          <Button
                            size="sm"
                            onClick={() => action(row, "receive")}
                          >
                            Nhận trả
                          </Button>
                        )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <Dialog
        open={!!detail}
        onOpenChange={(value) => {
          if (!value) setDetail(null);
        }}
        title={`Chi tiết phiếu ${detail?.code ?? ""}`}
        className="max-w-4xl"
      >
        {detail && (
          <div className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="bg-[#F8FAFC] rounded-lg p-4 border border-[#E2E8F0]">
                <h3 className="text-sm font-semibold text-[#1E293B] mb-3 flex items-center gap-2">
                  <Truck className="h-4 w-4" /> Thông tin phiếu
                </h3>
                <dl className="space-y-2">
                  <div>
                    <dt className="text-xs text-[#64748B]">Mã phiếu</dt>
                    <dd className="text-sm font-medium">{detail.code}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#64748B]">Ngày điều chuyển</dt>
                    <dd className="text-sm">
                      {formatDate(detail.operationDate)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#64748B]">Nơi đi</dt>
                    <dd className="text-sm">
                      {detail.sourceWarehouseId?.name ?? "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#64748B]">Nơi đến</dt>
                    <dd className="text-sm">
                      {detail.destinationWarehouseId?.name ?? "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#64748B]">Người tạo phiếu</dt>
                    <dd className="text-sm">
                      {detail.createdBy?.displayName ?? "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#64748B]">Ngày tạo phiếu</dt>
                    <dd className="text-sm">
                      {timestamp(detail.createdAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#64748B]">Trạng thái phiếu</dt>
                    <dd className={`text-sm font-medium ${
                      detail.status === "COMPLETED"
                        ? "text-green-700"
                        : detail.status === "DRAFT"
                          ? "text-amber-700"
                          : detail.status === "REJECTED"
                            ? "text-red-700"
                            : "text-slate-700"
                    }`}>
                      {STATUS[detail.status] ?? detail.status}
                    </dd>
                  </div>
                  <div className="md:col-span-2">
                    <dt className="text-xs text-[#64748B]">Ghi chú</dt>
                    <dd className="text-sm whitespace-pre-wrap">
                      {detail.note ?? "—"}
                    </dd>
                  </div>
                </dl>
              </div>
              <div className="bg-[#F8FAFC] rounded-lg p-4 border border-[#E2E8F0]">
                <h3 className="text-sm font-semibold text-[#1E293B] mb-3 flex items-center gap-2">
                  <User className="h-4 w-4" /> Thông tin bàn giao
                </h3>
                <dl className="space-y-2">
                  <div>
                    <dt className="text-xs text-[#64748B]">Người bàn giao</dt>
                    <dd className="text-sm">
                      {detail.dispatchedBy?.displayName ??
                        detail.senderKeeperId?.displayName ??
                        "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#64748B]">Người tiếp nhận</dt>
                    <dd className="text-sm">
                      {detail.receivedBy?.displayName ??
                        detail.receiverKeeperId?.displayName ??
                        "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#64748B]">Đại diện bộ phận</dt>
                    <dd className="text-sm">
                      {detail.receiverDepartmentId?.name ?? "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#64748B]">Thời gian bàn giao</dt>
                    <dd className="text-sm">
                      {timestamp(detail.dispatchedAt ?? detail.operationDate)}
                    </dd>
                  </div>
                  <div className="md:col-span-2">
                    <dt className="text-xs text-[#64748B]">Ghi chú bàn giao</dt>
                    <dd className="text-sm whitespace-pre-wrap">
                      {detail.note ?? "—"}
                    </dd>
                  </div>
                </dl>
              </div>
            <div className="bg-[#F8FAFC] rounded-lg p-4 border border-[#E2E8F0]">
              <h3 className="text-sm font-semibold text-[#1E293B] mb-3 flex items-center gap-2">
                <ClipboardList className="h-4 w-4" /> Danh sách thiết bị điều
                chuyển
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#E2E8F0] text-left">
                    <tr>
                      <th className="p-2 w-8">STT</th>
                      <th className="p-2">Mã thiết bị</th>
                      <th className="p-2">Tên thiết bị / Loại</th>
                      <th className="p-2">Serial Number</th>
                      <th className="p-2">Mã tài sản</th>
                      <th className="p-2 w-16">Số lượng</th>
                      <th className="p-2">Tình trạng</th>
                      <th className="p-2">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {detail.lines.map((line, index) => (
                      <tr key={index} className="p-2">
                        <td className="p-2 text-center">{index + 1}</td>
                        <td className="p-2">{formatLineDevice(line)}</td>
                        <td className="p-2">
                          {line.deviceId && typeof line.deviceId === "object"
                            ? line.deviceId.modelId?.name ?? "—"
                            : "—"}
                        </td>
                        <td className="p-2">
                          {formatLineSerial(line) || "—"}
                        </td>
                        <td className="p-2">
                          {line.assetCode ?? line.deviceName ?? "—"}
                        </td>
                        <td className="p-2 text-center">{line.quantity}</td>
                        <td className="p-2">{formatCondition(line.handoverCondition)}</td>
                        <td className="p-2 whitespace-pre-wrap">
                          {line.note ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button variant="outline" onClick={() => setDetail(null)}>
                Đóng
              </Button>
              <Button onClick={() => print(detail)}>
                <Printer /> In phiếu
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
