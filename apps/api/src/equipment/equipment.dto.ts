import { Type } from "class-transformer";
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  ArrayMaxSize,
  ValidateNested,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { DEVICE_GROUPS, PART_TRACKING_MODES, TECH_CONDITIONS, USAGE_STATUSES } from "./equipment.schemas";
import { INVENTORY_TYPES } from "../inventory/inventory.dto";

export class CreateDeviceDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 150)
  name?: string;

  @ApiProperty()
  @IsString()
  @Length(1, 80)
  assetCode!: string;

  @ApiProperty({ description: "Kho nhập ban đầu của thiết bị" })
  @IsMongoId()
  warehouseId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 500)
  initialReceiptNote?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 120)
  serial?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  modelId?: string;

  @ApiProperty()
  @IsMongoId()
  deviceTypeId!: string;

  // Nhóm thiết bị IT (bắt buộc, 1 trong 7 nhóm)
  @ApiProperty({ enum: DEVICE_GROUPS })
  @IsEnum(DEVICE_GROUPS)
  deviceGroup!: (typeof DEVICE_GROUPS)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  supplierId?: string;

  // Hãng sản xuất
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 150)
  manufacturer?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  purchasedAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 0 })
  @Min(0)
  @Max(99_999_999_999)
  purchasePrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  warrantyUntil?: string;

  // Thông số kỹ thuật (JSON linh hoạt theo từng nhóm thiết bị)
  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  specifications?: Record<string, unknown>;

  @ApiProperty({ enum: TECH_CONDITIONS })
  @IsEnum(TECH_CONDITIONS)
  techCondition!: (typeof TECH_CONDITIONS)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 1000)
  notes?: string;
}

export class UpdateDeviceDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 150)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 120)
  serial?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 80)
  assetCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  warehouseId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  departmentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  keeperId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  locationId?: string;

  @ApiPropertyOptional({ enum: USAGE_STATUSES })
  @IsOptional()
  @IsEnum(USAGE_STATUSES)
  usageStatus?: (typeof USAGE_STATUSES)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  modelId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  deviceTypeId?: string;

  @ApiPropertyOptional({ enum: DEVICE_GROUPS })
  @IsOptional()
  @IsEnum(DEVICE_GROUPS)
  deviceGroup?: (typeof DEVICE_GROUPS)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  supplierId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 150)
  manufacturer?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  purchasedAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 0 })
  @Min(0)
  @Max(99_999_999_999)
  purchasePrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  warrantyUntil?: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  specifications?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 50)
  employeeCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEnum(TECH_CONDITIONS)
  techCondition?: (typeof TECH_CONDITIONS)[number];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 1000)
  notes?: string;
}

export class InitialPartStockDto {
  @IsOptional()
  @IsMongoId()
  warehouseId?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(99_999_999)
  quantity?: number;

  @IsOptional()
  @IsEnum(INVENTORY_TYPES)
  type?: (typeof INVENTORY_TYPES)[number];

  @IsOptional()
  @IsString()
  @Length(1, 500)
  note?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  @Length(1, 120, { each: true })
  serials?: string[];
}

export class CreatePartDto {
  @ApiPropertyOptional({
    description: "Để trống để hệ thống tự sinh mã hiển thị ngắn",
  })
  @IsOptional()
  @IsString()
  @Length(1, 80)
  code?: string;

  @ApiProperty()
  @IsString()
  @Length(1, 150)
  name!: string;

  @ApiProperty({ enum: PART_TRACKING_MODES })
  @IsEnum(PART_TRACKING_MODES)
  trackingMode!: (typeof PART_TRACKING_MODES)[number];

  @ApiProperty()
  @IsMongoId()
  unitId!: string;

  @ApiProperty()
  @IsMongoId()
  componentTypeId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  modelId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  supplierId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 500)
  spec?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 500)
  note?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(99_999_999)
  minQty?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => InitialPartStockDto)
  initialStock?: InitialPartStockDto;
}

// Không cho sửa: code, trackingMode, stockQty (tồn kho chỉ qua nghiệp vụ)
export class UpdatePartDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 150)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  unitId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  componentTypeId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  modelId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  supplierId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 500)
  spec?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 500)
  note?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(99_999_999)
  minQty?: number;
}

export class UpdatePartStatusDto {
  @ApiProperty()
  @IsBoolean()
  isActive!: boolean;
}

export class UpdateDeviceAttachmentsDto {
  @ApiProperty({ type: [Object] })
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => AttachmentDto)
  attachments!: AttachmentDto[];
}

export class AttachmentDto {
  @ApiProperty()
  @IsString()
  @Length(1, 150)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 500)
  url?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 300)
  note?: string;
}