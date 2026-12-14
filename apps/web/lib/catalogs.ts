import { apiFetchAllPages } from "./api";

export type CatalogOption = {
  value: string;
  label: string;
  deviceTypeId?: string;
  componentTypeId?: string;
  warehouseId?: string;
  departmentId?: string;
};

/** Tải danh sách options cho select (chỉ danh mục đang hoạt động). */
export async function loadCatalogOptions(
  type: string,
  filters: {
    deviceTypeId?: string;
    componentTypeId?: string;
    warehouseId?: string;
    departmentId?: string;
    positionId?: string;
    status?: string;
  } = {},
): Promise<CatalogOption[]> {
  const params = new URLSearchParams({ isActive: "true", limit: "100" });
  if (filters.deviceTypeId) params.set("deviceTypeId", filters.deviceTypeId);
  if (filters.componentTypeId)
    params.set("componentTypeId", filters.componentTypeId);
  if (filters.warehouseId) params.set("warehouseId", filters.warehouseId);
  if (filters.departmentId) params.set("departmentId", filters.departmentId);
  if (filters.positionId) params.set("positionId", filters.positionId);
  if (filters.status) params.set("status", filters.status);
  const data = await apiFetchAllPages<Record<string, unknown>>(
    `/api/catalog/${type}`,
    params,
  );
  return data.map((item) => ({
    value: String(item._id),
    label:
      String(item.displayName ?? item.name ?? "") +
      (item.code ? ` (${String(item.code)})` : ""),
    deviceTypeId:
      item.deviceTypeId && typeof item.deviceTypeId === "object"
        ? String((item.deviceTypeId as { _id?: unknown })._id ?? "")
        : item.deviceTypeId
          ? String(item.deviceTypeId)
          : undefined,
    componentTypeId:
      item.componentTypeId && typeof item.componentTypeId === "object"
        ? String((item.componentTypeId as { _id?: unknown })._id ?? "")
        : item.componentTypeId
          ? String(item.componentTypeId)
          : undefined,
    warehouseId:
      item.warehouseId && typeof item.warehouseId === "object"
        ? String((item.warehouseId as { _id?: unknown })._id ?? "")
        : item.warehouseId
          ? String(item.warehouseId)
          : undefined,
    departmentId:
      item.departmentId && typeof item.departmentId === "object"
        ? String((item.departmentId as { _id?: unknown })._id ?? "")
        : item.departmentId
          ? String(item.departmentId)
          : undefined,
  }));
}

export const DEVICE_GROUPS = [
  "LAPTOP",
  "CPU",
  "MONITOR",
  "PRINTER",
  "PHONE",
  "MOUSE",
  "KEYBOARD",
] as const;

export type DeviceGroupKey = (typeof DEVICE_GROUPS)[number];

export const DEVICE_GROUP_LABELS: Record<string, string> = {
  LAPTOP: "Laptop",
  CPU: "CPU (Máy tính để bàn)",
  MONITOR: "Màn hình",
  PRINTER: "Máy in",
  PHONE: "Điện thoại",
  MOUSE: "Chuột",
  KEYBOARD: "Bàn phím",
};

export const DEVICE_TYPE_LABELS: Record<string, string> = {
  GOOD: "Tốt",
  DEGRADED: "Suy giảm",
  BROKEN: "Hỏng",
};

export const USAGE_STATUS_LABELS: Record<string, string> = {
  NOT_RECEIVED: "Chưa nhập kho",
  CHUA_SU_DUNG: "Chưa sử dụng",
  DANG_SU_DUNG: "Đang sử dụng",
  DANG_BAO_TRI: "Đang bảo trì",
  DANG_SUA_CHUA: "Đang sửa chữa",
  HONG: "Hỏng",
  THANH_LY: "Thanh lý",
  // Tương thích dữ liệu cũ nếu còn trong DB
  IN_STOCK: "Chưa sử dụng",
  IN_USE: "Đang sử dụng",
  LENT: "Đang cho mượn",
  REPAIRING: "Đang sửa chữa",
  DISPOSED: "Đã thanh lý",
  LOST: "Mất thiết bị",
};

export const FILTERABLE_USAGE_STATUSES: Array<{ value: string; label: string }> = [
  { value: "CHUA_SU_DUNG", label: "Chưa sử dụng" },
  { value: "DANG_SU_DUNG", label: "Đang sử dụng" },
  { value: "DANG_BAO_TRI", label: "Đang bảo trì" },
  { value: "DANG_SUA_CHUA", label: "Đang sửa chữa" },
  { value: "HONG", label: "Hỏng" },
  { value: "THANH_LY", label: "Thanh lý" },
];

export function getUsageStatusVariant(
  status?: string,
): "success" | "info" | "warning" | "destructive" | "neutral" | "default" {
  switch (status) {
    case "DANG_SU_DUNG":
    case "IN_USE":
      return "info";
    case "CHUA_SU_DUNG":
    case "IN_STOCK":
      return "success";
    case "DANG_BAO_TRI":
    case "LENT":
      return "warning";
    case "DANG_SUA_CHUA":
    case "REPAIRING":
      return "warning";
    case "HONG":
    case "LOST":
      return "destructive";
    case "THANH_LY":
    case "DISPOSED":
    case "NOT_RECEIVED":
      return "neutral";
    default:
      return "default";
  }
}

export function getTechConditionVariant(
  condition?: string,
): "success" | "warning" | "destructive" | "neutral" {
  if (condition === "GOOD") return "success";
  if (condition === "DEGRADED") return "warning";
  if (condition === "BROKEN") return "destructive";
  return "neutral";
}

export const PART_TRACKING_LABELS: Record<string, string> = {
  QUANTITY: "Theo số lượng",
  SERIAL: "Theo serial (từng chiếc)",
};

export const PART_SERIAL_STATUS_LABELS: Record<string, string> = {
  IN_STOCK: "Trong kho",
  RESERVED: "Đã đặt trước",
  ISSUED: "Đã cấp phát",
  REPAIRING: "Đang sửa chữa",
  BROKEN: "Hỏng",
  DISPOSED: "Đã thanh lý",
};

export function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("vi-VN");
}

export function formatMoney(value?: number | null): string {
  if (value === undefined || value === null) return "—";
  return new Intl.NumberFormat("vi-VN").format(value) + " đ";
}
