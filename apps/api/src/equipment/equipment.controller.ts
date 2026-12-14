import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiCookieAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { CurrentUser, RequirePermissions } from "../auth/auth.decorators";
import { SESSION_COOKIE } from "../auth/auth.constants";
import type { CurrentActor } from "../auth/auth.types";
import {
  CreateDeviceDto,
  UpdateDeviceAttachmentsDto,
  UpdateDeviceDto,
} from "./equipment.dto";
import { EquipmentService } from "./equipment.service";
import {
  CommitEquipmentImportDto,
  PreviewEquipmentImportDto,
} from "./equipment-import.dto";
import { EquipmentImportService } from "./equipment-import.service";

@ApiTags("equipment")
@ApiCookieAuth(SESSION_COOKIE)
@Controller("api")
export class EquipmentController {
  constructor(
    private readonly equipment: EquipmentService,
    private readonly imports: EquipmentImportService,
  ) {}

  @Post("devices/import/preview")
  @RequirePermissions("devices.import")
  @ApiOperation({ summary: "Kiểm tra trước dữ liệu import thiết bị" })
  previewDevices(
    @Body() input: PreviewEquipmentImportDto,
    @CurrentUser() actor: CurrentActor,
  ) {
    return this.imports.preview("DEVICE", input, actor);
  }

  @Post("devices/import/commit")
  @RequirePermissions("devices.import")
  @ApiOperation({ summary: "Xác nhận import thiết bị đã preview" })
  commitDevices(
    @Body() input: CommitEquipmentImportDto,
    @CurrentUser() actor: CurrentActor,
  ) {
    return this.imports.commit("DEVICE", input, actor);
  }

  @Post("parts/import/preview")
  @RequirePermissions("components.import")
  previewParts(
    @Body() input: PreviewEquipmentImportDto,
    @CurrentUser() actor: CurrentActor,
  ) {
    return this.imports.preview("PART", input, actor);
  }

  @Post("parts/import/commit")
  @RequirePermissions("components.import")
  commitParts(
    @Body() input: CommitEquipmentImportDto,
    @CurrentUser() actor: CurrentActor,
  ) {
    return this.imports.commit("PART", input, actor);
  }

  @Get("devices")
  @RequirePermissions("devices.read")
  @ApiOperation({ summary: "Danh sách thiết bị (tìm kiếm, lọc, phân trang)" })
  listDevices(
    @Query()
    query: {
      q?: string;
      deviceTypeId?: string;
      deviceGroup?: string;
      modelId?: string;
      available?: string;
      usageStatus?: string;
      techCondition?: string;
      departmentId?: string;
      keeperId?: string;
      warehouseId?: string;
      locationId?: string;
      warrantyStatus?: string;
      sortBy?: string;
      sortDir?: string;
      page?: string;
      limit?: string;
    },
  ) {
    return this.equipment.listDevices(query);
  }

  @Get("devices/:id")
  @RequirePermissions("devices.read")
  @ApiOperation({ summary: "Chi tiết hồ sơ thiết bị" })
  getDevice(@Param("id") id: string) {
    return this.equipment.getDevice(id);
  }

  @Post("devices")
  @RequirePermissions("devices.manage")
  @ApiOperation({
    summary: "Tạo hồ sơ thiết bị",
    description:
      "Tồn kho/người giữ/trạng thái không sửa trực tiếp sau khi tạo; chỉ qua nghiệp vụ.",
  })
  createDevice(
    @Body() input: CreateDeviceDto,
    @CurrentUser() actor: CurrentActor,
  ) {
    return this.equipment.createDevice(input, actor);
  }

  @Patch("devices/:id")
  @RequirePermissions("devices.manage")
  @ApiOperation({
    summary: "Cập nhật hồ sơ thiết bị",
    description:
      "Cho phép sửa toàn bộ hồ sơ thiết bị bao gồm mã, nhóm, loại, model, nhà cung cấp, hãng, ngày mua, giá, bảo hành, tình trạng kỹ thuật, thông số kỹ thuật, ghi chú, kho quản lý, phòng ban, người sử dụng, vị trí và trạng thái sử dụng.",
  })
  updateDevice(
    @Param("id") id: string,
    @Body() input: UpdateDeviceDto,
    @CurrentUser() actor: CurrentActor,
  ) {
    return this.equipment.updateDevice(id, input, actor);
  }

  @Delete("devices/:id")
  @RequirePermissions("devices.manage")
  @ApiOperation({ summary: "Ngừng sử dụng thiết bị (soft delete)" })
  removeDevice(@Param("id") id: string, @CurrentUser() actor: CurrentActor) {
    return this.equipment.removeDevice(id, actor);
  }

  @Patch("devices/:id/attachments")
  @RequirePermissions("devices.manage")
  @ApiOperation({ summary: "Cập nhật tệp đính kèm hồ sơ thiết bị" })
  updateAttachments(
    @Param("id") id: string,
    @Body() input: UpdateDeviceAttachmentsDto,
    @CurrentUser() actor: CurrentActor,
  ) {
    return this.equipment.updateDeviceAttachments(id, input, actor);
  }

}
