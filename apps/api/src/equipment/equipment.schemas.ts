import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Schema as MongooseSchema, Types } from "mongoose";

export type DeviceDocument = HydratedDocument<Device>;
export type PartDocument = HydratedDocument<Part>;
export type PartSerialDocument = HydratedDocument<PartSerial>;

export const DEVICE_GROUPS = [
  "MOUSE",
  "KEYBOARD",
  "MONITOR",
  "CPU",
  "LAPTOP",
  "PRINTER",
  "PHONE",
] as const;

export const TECH_CONDITIONS = ["GOOD", "DEGRADED", "BROKEN"] as const;

export const USAGE_STATUSES = [
  "NOT_RECEIVED",
  "CHUA_SU_DUNG",
  "DANG_SU_DUNG",
  "DANG_BAO_TRI",
  "DANG_SUA_CHUA",
  "HONG",
  "THANH_LY",
] as const;
export const PART_TRACKING_MODES = ["QUANTITY", "SERIAL"] as const;
export const PART_SERIAL_STATUSES = [
  "IN_STOCK",
  "RESERVED",
  "ISSUED",
  "REPAIRING",
  "BROKEN",
  "DISPOSED",
] as const;

export const DEVICE_GROUP_LABELS: Record<string, string> = {
  MOUSE: "Chuột",
  KEYBOARD: "Bàn phím",
  MONITOR: "Màn hình",
  CPU: "CPU (máy tính để bàn)",
  LAPTOP: "Laptop",
  PRINTER: "Máy in",
  PHONE: "Điện thoại",
};

export const USAGE_STATUS_LABELS: Record<string, string> = {
  NOT_RECEIVED: "Chưa nhập kho",
  CHUA_SU_DUNG: "Chưa sử dụng",
  DANG_SU_DUNG: "Đang sử dụng",
  DANG_BAO_TRI: "Đang bảo trì",
  DANG_SUA_CHUA: "Đang sửa chữa",
  HONG: "Hỏng",
  THANH_LY: "Thanh lý",
};

export class Attachment {
  @Prop({ required: true, trim: true, maxlength: 150 })
  name!: string;

  @Prop({ trim: true, maxlength: 500 })
  url?: string;

  @Prop({ trim: true, maxlength: 300 })
  note?: string;
}

// Há»“ sÆ¡ thiáº¿t bá»‹
@Schema({ collection: "devices", timestamps: true })
export class Device {
  @Prop({ trim: true, maxlength: 150 })
  name?: string;

  @Prop({ required: true, trim: true, uppercase: true, maxlength: 80 })
  assetCode!: string;

  @Prop({ trim: true, uppercase: true, maxlength: 120 })
  serial?: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "ItemModel" })
  modelId?: Types.ObjectId;

  // Nhóm thiết bị IT (1 trong 7 nhóm cho phép)
  @Prop({
    required: true,
    type: String,
    enum: DEVICE_GROUPS,
  })
  deviceGroup!: (typeof DEVICE_GROUPS)[number];

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "DeviceType" })
  deviceTypeId?: Types.ObjectId;

  // Hãng sản xuất
  @Prop({ trim: true, maxlength: 150 })
  manufacturer?: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Supplier" })
  supplierId?: Types.ObjectId;

  // Thông số kỹ thuật (JSON linh hoạt theo từng nhóm thiết bị)
  @Prop({ type: MongooseSchema.Types.Mixed })
  specifications?: Record<string, unknown>;

  @Prop()
  purchasedAt?: Date;

  @Prop()
  receivedAt?: Date;

  @Prop({ min: 0 })
  purchasePrice?: number;

  @Prop()
  warrantyUntil?: Date;

  @Prop({
    required: true,
    type: String,
    enum: TECH_CONDITIONS,
    default: "GOOD",
  })
  techCondition!: (typeof TECH_CONDITIONS)[number];

  // Trạng thái sử dụng chỉ thay đổi qua nghiệp vụ (cấp phát/thu hồi/điều chuyển...)
  @Prop({
    required: true,
    type: String,
    enum: USAGE_STATUSES,
    default: "CHUA_SU_DUNG",
  })
  usageStatus!: (typeof USAGE_STATUSES)[number];

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Warehouse" })
  warehouseId?: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Location" })
  locationId?: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Department" })
  departmentId?: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "OperationDocument" })
  loanId?: Types.ObjectId;
  @Prop() borrowedAt?: Date;
  @Prop() loanDueDate?: Date;

  // Mã nhân viên đang sử dụng (snapshot từ keeper)
  @Prop({ trim: true, uppercase: true, maxlength: 50 })
  employeeCode?: string;

  // Người giữ chỉ thay đổi qua nghiệp vụ cấp phát/thu hồi
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Keeper" })
  keeperId?: Types.ObjectId;

  @Prop({ type: [Attachment], default: [] })
  attachments!: Attachment[];

  @Prop({ trim: true, maxlength: 1000 })
  notes?: string;

  @Prop({ default: true })
  isActive!: boolean;
}

export const DeviceSchema = SchemaFactory.createForClass(Device);
DeviceSchema.index({ assetCode: 1 }, { unique: true });
DeviceSchema.index({ serial: 1 }, { unique: true, sparse: true });
DeviceSchema.index({ usageStatus: 1, techCondition: 1 });
DeviceSchema.index({ deviceTypeId: 1 });
DeviceSchema.index({ departmentId: 1 });
DeviceSchema.index({ keeperId: 1 });
DeviceSchema.index({ locationId: 1 });
DeviceSchema.index({ modelId: 1 });
DeviceSchema.index({ warehouseId: 1, isActive: 1 });

// Linh kiá»‡n - quáº£n lÃ½ theo sá»‘ lÆ°á»£ng hoáº·c theo tá»«ng chiáº¿c cÃ³ serial
@Schema({ collection: "parts", timestamps: true })
export class Part {
  @Prop({ required: true, trim: true, uppercase: true, maxlength: 80 })
  code!: string;

  @Prop({ required: true, trim: true, maxlength: 150 })
  name!: string;

  @Prop({ required: true, type: String, enum: PART_TRACKING_MODES })
  trackingMode!: (typeof PART_TRACKING_MODES)[number];

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Unit", required: true })
  unitId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "ComponentType" })
  componentTypeId?: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "ItemModel" })
  modelId?: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Supplier" })
  supplierId?: Types.ObjectId;

  @Prop({ trim: true, maxlength: 500 })
  spec?: string;

  @Prop({ trim: true, maxlength: 500 })
  note?: string;

  @Prop({ required: true, min: 0, default: 0 })
  minQty!: number;

  // Tá»“n kho chá»‰ thay Ä‘á»•i qua nghiá»‡p vá»¥ nháº­p/xuáº¥t (sá»‘ dÆ° Ä‘áº§u ká»³, cáº¥p phÃ¡t...)
  @Prop({ required: true, min: 0, default: 0 })
  stockQty!: number;

  @Prop({ default: true })
  isActive!: boolean;
}

export const PartSchema = SchemaFactory.createForClass(Part);
PartSchema.index({ code: 1 }, { unique: true });
PartSchema.index({ name: 1 });
PartSchema.index({ trackingMode: 1, isActive: 1 });
PartSchema.index({ componentTypeId: 1 });
PartSchema.index({ modelId: 1 });

// Tá»«ng chiáº¿c linh kiá»‡n cÃ³ serial (chá»‰ táº¡o qua nghiá»‡p vá»¥ nháº­p kho á»Ÿ bÆ°á»›c sau)
@Schema({ collection: "part_serials", timestamps: true })
export class PartSerial {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: "Part",
    required: true,
  })
  partId!: Types.ObjectId;

  @Prop({ required: true, trim: true, uppercase: true, maxlength: 120 })
  serial!: string;

  @Prop({
    required: true,
    type: String,
    enum: PART_SERIAL_STATUSES,
    default: "IN_STOCK",
  })
  status!: (typeof PART_SERIAL_STATUSES)[number];

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Warehouse" })
  warehouseId?: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: "Location" })
  locationId?: Types.ObjectId;

  @Prop({ trim: true, maxlength: 300 })
  note?: string;
}

export const PartSerialSchema = SchemaFactory.createForClass(PartSerial);
PartSerialSchema.index({ partId: 1, serial: 1 }, { unique: true });
PartSerialSchema.index({ partId: 1, status: 1 });
