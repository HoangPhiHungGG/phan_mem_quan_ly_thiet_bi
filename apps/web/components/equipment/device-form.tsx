"use client";

import { FormEvent, useMemo, useState } from "react";
import {
  Cpu,
  FileText,
  Info,
  PackageCheck,
  ShoppingBag,
} from "lucide-react";
import { CatalogCombobox } from "@/components/catalog/catalog-combobox";
import { Button } from "@/components/ui/button";
import { DatePicker, Input, Select, Textarea } from "@/components/ui/input";
import {
  DEVICE_GROUPS,
  DEVICE_GROUP_LABELS,
  DEVICE_TYPE_LABELS,
  FILTERABLE_USAGE_STATUSES,
  USAGE_STATUS_LABELS,
  type CatalogOption,
} from "@/lib/catalogs";

type SpecField = {
  key: string;
  label: string;
  placeholder: string;
};

const SPEC_FIELDS_BY_GROUP: Record<string, SpecField[]> = {
  LAPTOP: [
    { key: "cpu", label: "CPU", placeholder: "VD: Intel Core i7-1365U" },
    { key: "ram", label: "RAM", placeholder: "VD: 16GB DDR5" },
    { key: "ssd", label: "Ổ cứng SSD", placeholder: "VD: 512GB NVMe" },
    { key: "gpu", label: "Card đồ họa (GPU)", placeholder: "VD: Intel Iris Xe" },
    { key: "screen", label: "Màn hình", placeholder: "VD: 14 inch FHD IPS" },
  ],
  CPU: [
    { key: "cpu", label: "CPU", placeholder: "VD: Intel Core i5-13400" },
    { key: "ram", label: "RAM", placeholder: "VD: 16GB DDR4" },
    { key: "mainboard", label: "Mainboard", placeholder: "VD: ASUS B760M" },
    { key: "storage", label: "SSD / HDD", placeholder: "VD: 512GB NVMe + 1TB HDD" },
    { key: "gpu", label: "Card đồ họa (GPU)", placeholder: "VD: NVIDIA RTX 3060" },
  ],
  MONITOR: [
    { key: "size", label: "Kích thước", placeholder: "VD: 27 inch" },
    { key: "resolution", label: "Độ phân giải", placeholder: "VD: 2560 x 1440 (2K)" },
    { key: "refreshRate", label: "Tần số quét", placeholder: "VD: 75Hz / 144Hz" },
    { key: "ports", label: "Cổng kết nối", placeholder: "VD: HDMI, DisplayPort, USB-C" },
  ],
  PRINTER: [
    { key: "printerType", label: "Loại máy in", placeholder: "VD: Laser đen trắng đa năng" },
    { key: "connection", label: "Kết nối", placeholder: "VD: USB, LAN, WiFi" },
    { key: "ipAddress", label: "Địa chỉ IP", placeholder: "VD: 192.168.1.250" },
    { key: "printTech", label: "Công nghệ in", placeholder: "VD: Laser / In phun" },
  ],
  PHONE: [
    { key: "phoneModel", label: "Dòng máy / Model", placeholder: "VD: iPhone 15 Pro" },
    { key: "imei", label: "Số IMEI", placeholder: "VD: 356938035643809" },
    { key: "ram", label: "RAM", placeholder: "VD: 8GB" },
    { key: "storage", label: "Bộ nhớ trong", placeholder: "VD: 256GB" },
  ],
  MOUSE: [
    { key: "connection", label: "Loại kết nối", placeholder: "VD: Không dây 2.4GHz / Bluetooth / USB" },
    { key: "brandModel", label: "Hãng và Model chi tiết", placeholder: "VD: Logitech MX Master 3S" },
  ],
  KEYBOARD: [
    { key: "connection", label: "Loại kết nối", placeholder: "VD: Có dây USB / Bluetooth" },
    { key: "brandModel", label: "Hãng và Model chi tiết", placeholder: "VD: Keychron K2 Pro" },
  ],
};

export type DeviceFormValues = {
  assetCode: string;
  name: string;
  deviceGroup: string;
  deviceTypeId: string;
  manufacturer: string;
  modelId: string;
  serial: string;
  techCondition: string;
  supplierId: string;
  purchasedAt: string;
  purchasePrice: string;
  warrantyUntil: string;
  warehouseId: string;
  departmentId: string;
  keeperId: string;
  locationId: string;
  usageStatus: string;
  initialReceiptNote: string;
  notes: string;
  specifications: Record<string, string>;
};

export type DeviceFormErrors = Partial<Record<keyof DeviceFormValues, string>>;

function SectionHeading({
  icon: Icon,
  step,
  title,
  subtitle,
}: {
  icon: typeof Info;
  step: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mb-3.5 flex items-center gap-2.5 border-b border-[#E2E8F0] pb-2.5">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-xs font-semibold text-[#2563EB]">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[#1E293B]">
          {step}. {title}
        </p>
        {subtitle && <p className="text-xs text-[#64748B]">{subtitle}</p>}
      </div>
    </div>
  );
}

export function DeviceForm({
  mode,
  initialValues,
  readOnlyUsage,
  opts,
  canManageCatalog,
  onOptionCreated,
  onSubmit,
  onCancel,
  saving,
  serverError,
}: {
  mode: "create" | "edit";
  initialValues: Partial<DeviceFormValues>;
  readOnlyUsage?: {
    usageStatus?: string;
    warehouseName?: string;
    departmentName?: string;
    keeperName?: string;
  };
  opts: Record<string, CatalogOption[]>;
  canManageCatalog: boolean;
  onOptionCreated: (key: string, option: CatalogOption) => void;
  onSubmit: (values: DeviceFormValues) => Promise<void>;
  onCancel?: () => void;
  saving: boolean;
  serverError?: string;
}) {
  const [values, setValues] = useState<DeviceFormValues>({
    assetCode: initialValues.assetCode ?? "",
    name: initialValues.name ?? "",
    deviceGroup: initialValues.deviceGroup ?? "LAPTOP",
    deviceTypeId: initialValues.deviceTypeId ?? "",
    manufacturer: initialValues.manufacturer ?? "",
    modelId: initialValues.modelId ?? "",
    serial: initialValues.serial ?? "",
    techCondition: initialValues.techCondition ?? "GOOD",
    supplierId: initialValues.supplierId ?? "",
    purchasedAt: initialValues.purchasedAt ?? "",
    purchasePrice: initialValues.purchasePrice ?? "",
    warrantyUntil: initialValues.warrantyUntil ?? "",
    warehouseId: initialValues.warehouseId ?? "",
    departmentId: initialValues.departmentId ?? "",
    keeperId: initialValues.keeperId ?? "",
    locationId: initialValues.locationId ?? "",
    usageStatus: initialValues.usageStatus ?? "",
    initialReceiptNote: initialValues.initialReceiptNote ?? "",
    notes: initialValues.notes ?? "",
    specifications: initialValues.specifications ?? {},
  });
  const [errors, setErrors] = useState<DeviceFormErrors>({});

  const specFields = useMemo(
    () => SPEC_FIELDS_BY_GROUP[values.deviceGroup] ?? [],
    [values.deviceGroup],
  );

  function setField<K extends keyof DeviceFormValues>(
    key: K,
    value: DeviceFormValues[K],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function setSpec(key: string, value: string) {
    setValues((current) => ({
      ...current,
      specifications: { ...current.specifications, [key]: value },
    }));
  }

  function validate(): boolean {
    const next: DeviceFormErrors = {};
    if (mode === "create" && !values.assetCode.trim()) {
      next.assetCode = "Vui lòng nhập mã thiết bị.";
    }
    if (!values.deviceGroup) {
      next.deviceGroup = "Vui lòng chọn nhóm thiết bị.";
    }
    if (!values.deviceTypeId) {
      next.deviceTypeId = "Vui lòng chọn loại thiết bị.";
    }
    if (mode === "create" && !values.warehouseId) {
      next.warehouseId = "Vui lòng chọn kho nhập ban đầu.";
    }
    if (values.purchasePrice.trim() && Number(values.purchasePrice) < 0) {
      next.purchasePrice = "Giá mua không được nhỏ hơn 0.";
    }
    if (
      values.purchasedAt &&
      values.warrantyUntil &&
      values.warrantyUntil < values.purchasedAt
    ) {
      next.warrantyUntil = "Ngày hết bảo hành không được trước ngày mua.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (!validate()) return;
    await onSubmit(values);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {serverError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {serverError}
        </div>
      )}

      {/* 1. Thông tin cơ bản */}
      <section className="rounded-xl border border-[#E2E8F0] bg-slate-50/40 p-4 sm:p-5">
        <SectionHeading
          icon={Info}
          step="1"
          title="Thông tin cơ bản"
          subtitle="Định danh tài sản, phân nhóm IT và tình trạng kỹ thuật"
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Input
            label="Mã thiết bị *"
            value={values.assetCode}
            maxLength={80}
            placeholder="VD: IT-LAP-001"
            error={errors.assetCode}
            onChange={(e) => setField("assetCode", e.target.value)}
          />
          <Input
            label="Tên thiết bị"
            value={values.name}
            maxLength={150}
            placeholder="VD: Laptop Dell Latitude 5440"
            onChange={(e) => setField("name", e.target.value)}
          />
          <Select
            label="Nhóm thiết bị *"
            value={values.deviceGroup}
            error={errors.deviceGroup}
            options={DEVICE_GROUPS.map((group) => ({
              value: group,
              label: DEVICE_GROUP_LABELS[group] ?? group,
            }))}
            onChange={(e) => setField("deviceGroup", e.target.value)}
          />
          <div>
            <CatalogCombobox
              name="deviceTypeId"
              label="Loại thiết bị *"
              type="device-types"
              options={opts.deviceTypes ?? []}
              value={values.deviceTypeId}
              onValueChange={(value) => {
                setField("deviceTypeId", value);
              }}
              onCreated={(option) => onOptionCreated("deviceTypes", option)}
              canCreate={canManageCatalog}
              required
              placeholder="Tìm hoặc chọn loại thiết bị..."
            />
            {errors.deviceTypeId && (
              <span className="mt-1 block text-xs text-red-600">
                {errors.deviceTypeId}
              </span>
            )}
          </div>
          <Input
            label="Hãng sản xuất"
            value={values.manufacturer}
            maxLength={150}
            placeholder="VD: Dell, HP, Lenovo, Logitech..."
            onChange={(e) => setField("manufacturer", e.target.value)}
          />
          <Select
            label="Tình trạng kỹ thuật *"
            value={values.techCondition}
            options={Object.entries(DEVICE_TYPE_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
            onChange={(e) => setField("techCondition", e.target.value)}
          />
        </div>
      </section>

      {/* 2. Thông tin kỹ thuật (động theo nhóm thiết bị) */}
      <section className="rounded-xl border border-[#E2E8F0] bg-slate-50/40 p-4 sm:p-5">
        <SectionHeading
          icon={Cpu}
          step="2"
          title={`Thông số kỹ thuật · ${DEVICE_GROUP_LABELS[values.deviceGroup] ?? values.deviceGroup}`}
          subtitle="Hiển thị các trường cấu hình phù hợp theo nhóm thiết bị đã chọn"
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {specFields.map((field) => (
            <Input
              key={field.key}
              label={field.label}
              value={values.specifications[field.key] ?? ""}
              placeholder={field.placeholder}
              onChange={(e) => setSpec(field.key, e.target.value)}
            />
          ))}
        </div>
      </section>

      {/* 3. Thông tin mua hàng */}
      <section className="rounded-xl border border-[#E2E8F0] bg-slate-50/40 p-4 sm:p-5">
        <SectionHeading
          icon={ShoppingBag}
          step="3"
          title="Thông tin mua hàng & bảo hành"
          subtitle="Nhà cung cấp, giá trị tài sản và thời hạn bảo hành"
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <CatalogCombobox
              name="supplierId"
              label="Nhà cung cấp"
              type="suppliers"
              options={opts.suppliers ?? []}
              value={values.supplierId}
              onValueChange={(value) => setField("supplierId", value)}
              onCreated={(option) => onOptionCreated("suppliers", option)}
              canCreate={canManageCatalog}
              placeholder="Tìm nhà cung cấp..."
            />
          </div>
          <DatePicker
            label="Ngày mua"
            value={values.purchasedAt}
            onChange={(e) => setField("purchasedAt", e.target.value)}
          />
          <Input
            label="Giá mua (VNĐ)"
            type="number"
            min={0}
            value={values.purchasePrice}
            placeholder="0"
            error={errors.purchasePrice}
            onChange={(e) => setField("purchasePrice", e.target.value)}
          />
          <DatePicker
            label="Bảo hành đến"
            value={values.warrantyUntil}
            error={errors.warrantyUntil}
            onChange={(e) => setField("warrantyUntil", e.target.value)}
          />
        </div>
      </section>

      {/* 4. Thông tin sử dụng & kho */}
      <section className="rounded-xl border border-[#E2E8F0] bg-slate-50/40 p-4 sm:p-5">
        <SectionHeading
          icon={PackageCheck}
          step="4"
          title="Thông tin sử dụng & lưu kho"
          subtitle="Vị trí kho và phân bổ sử dụng được quản lý chặt chẽ qua nghiệp vụ"
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <CatalogCombobox
              name="warehouseId"
              label="Kho quản lý *"
              type="warehouses"
              options={opts.warehouses ?? []}
              value={values.warehouseId}
              onValueChange={(value) => setField("warehouseId", value)}
              canCreate={false}
              onCreated={() => undefined}
              required
              placeholder="Chọn kho quản lý..."
            />
            {errors.warehouseId && (
              <span className="mt-1 block text-xs text-red-600">
                {errors.warehouseId}
              </span>
            )}
          </div>
          <div>
            <CatalogCombobox
              name="departmentId"
              label="Phòng ban"
              type="departments"
              options={opts.departments ?? []}
              value={values.departmentId}
              onValueChange={(value) => setField("departmentId", value)}
              canCreate={false}
              onCreated={() => undefined}
              placeholder="Chọn phòng ban..."
            />
          </div>
          <div>
            <CatalogCombobox
              name="keeperId"
              label="Người sử dụng"
              type="keepers"
              options={opts.keepers ?? []}
              value={values.keeperId}
              onValueChange={(value) => setField("keeperId", value)}
              canCreate={false}
              onCreated={() => undefined}
              placeholder="Chọn người sử dụng..."
            />
          </div>
          <div>
            <CatalogCombobox
              name="locationId"
              label="Vị trí"
              type="locations"
              options={opts.locations ?? []}
              value={values.locationId}
              onValueChange={(value) => setField("locationId", value)}
              canCreate={false}
              onCreated={() => undefined}
              placeholder="Chọn vị trí..."
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-1">
            <Select
              label="Trạng thái sử dụng *"
              value={values.usageStatus}
              options={FILTERABLE_USAGE_STATUSES.map((s) => ({
                value: s.value,
                label: s.label,
              }))}
              onChange={(e) => setField("usageStatus", e.target.value)}
              required
              placeholder="Chọn trạng thái..."
            />
          </div>
        </div>
      </section>

      {/* 5. Ghi chú & mô tả bổ sung */}
      <section className="rounded-xl border border-[#E2E8F0] bg-slate-50/40 p-4 sm:p-5">
        <SectionHeading
          icon={FileText}
          step="5"
          title="Ghi chú"
          subtitle="Thông tin bổ sung, lưu ý bảo quản hoặc phụ kiện đi kèm"
        />
        <Textarea
          label="Ghi chú thiết bị"
          rows={3}
          maxLength={1000}
          value={values.notes}
          placeholder="Nhập ghi chú về phụ kiện, tình trạng thực tế..."
          onChange={(e) => setField("notes", e.target.value)}
        />
      </section>

      <div className="flex items-center justify-end gap-2.5 border-t border-[#E2E8F0] pt-4">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={onCancel}
          >
            Hủy bỏ
          </Button>
        )}
        <Button type="submit" loading={saving}>
          {mode === "create" ? "Lưu thiết bị mới" : "Lưu thay đổi"}
        </Button>
      </div>
    </form>
  );
}
