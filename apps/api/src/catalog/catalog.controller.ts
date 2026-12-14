import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  NotFoundException,
} from "@nestjs/common";
import { ApiCookieAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { CurrentUser, RequirePermissions } from "../auth/auth.decorators";
import { SESSION_COOKIE } from "../auth/auth.constants";
import type { CurrentActor } from "../auth/auth.types";
import {
  CATALOG_TYPES,
  CreateCatalogDto,
  UpdateCatalogDto,
  UpdateCatalogStatusDto,
} from "./catalog.dto";
import { CatalogService } from "./catalog.service";
import { Types } from "mongoose";

@ApiTags("catalog")
@ApiCookieAuth(SESSION_COOKIE)
@Controller("api/catalog")
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  private assertDeviceCatalog(type: string) {
    if (["component-types", "component-models", "units"].includes(type))
      throw new NotFoundException();
  }

  @Get(":type")
  @RequirePermissions("catalog.read")
  @ApiOperation({ summary: "Danh sách phần tử của một danh mục (phân trang)" })
  list(
    @Param("type") type: string,
    @Query()
    query: {
      q?: string;
      isActive?: string;
      deviceTypeId?: string;
      componentTypeId?: string;
      departmentId?: string;
      positionId?: string;
      status?: string;
      page?: string;
      limit?: string;
    },
  ) {
    this.assertDeviceCatalog(type);
    return this.catalog.list(type, query);
  }

  @Get(":type/:id")
  @RequirePermissions("catalog.read")
  @ApiOperation({ summary: "Chi tiết một phần tử danh mục" })
  get(@Param("type") type: string, @Param("id") id: string) {
    this.assertDeviceCatalog(type);
    return this.catalog.get(type, id);
  }

  @Post(":type")
  @RequirePermissions("catalog.manage")
  @ApiOperation({ summary: "Tạo phần tử danh mục" })
  create(
    @Param("type") type: string,
    @Body() input: CreateCatalogDto,
    @CurrentUser() actor: CurrentActor,
  ) {
    this.assertDeviceCatalog(type);
    return this.catalog.create(type, input, actor);
  }

  @Patch(":type/:id")
  @RequirePermissions("catalog.manage")
  @ApiOperation({ summary: "Cập nhật phần tử danh mục" })
  update(
    @Param("type") type: string,
    @Param("id") id: string,
    @Body() input: UpdateCatalogDto,
    @CurrentUser() actor: CurrentActor,
  ) {
    this.assertDeviceCatalog(type);
    return this.catalog.update(type, id, input, actor);
  }

  @Patch(":type/:id/status")
  @RequirePermissions("catalog.manage")
  @ApiOperation({
    summary: "Ngừng sử dụng / kích hoạt lại phần tử danh mục",
  })
  setStatus(
    @Param("type") type: string,
    @Param("id") id: string,
    @Body() input: UpdateCatalogStatusDto,
    @CurrentUser() actor: CurrentActor,
  ) {
    this.assertDeviceCatalog(type);
    return this.catalog.setStatus(type, id, input.isActive, actor);
  }

  @Delete(":type/:id")
  @RequirePermissions("catalog.manage")
  @ApiOperation({
    summary: "Xóa phần tử danh mục",
    description:
      "Chỉ xóa được khi chưa được chứng từ nào sử dụng; ngược lại trả 409 CATALOG_IN_USE.",
  })
  remove(
    @Param("type") type: string,
    @Param("id") id: string,
    @CurrentUser() actor: CurrentActor,
  ) {
    this.assertDeviceCatalog(type);
    return this.catalog.remove(type, id, actor);
  }

  @Get("positions/department/:departmentId")
  @RequirePermissions("catalog.read")
  @ApiOperation({ summary: "Lấy danh sách chức vụ theo phòng ban" })
  async getPositionsByDepartment(
    @Param("departmentId") departmentId: string,
    @Query("isActive") isActive?: string,
  ) {
    return this.catalog.list("positions", {
      departmentId,
      isActive,
      page: "1",
      limit: "1000",
    });
  }

  @Post("positions/:id/validate")
  @RequirePermissions("catalog.manage")
  @ApiOperation({ summary: "Validate chức vụ thuộc phòng ban" })
  async validatePositionDepartment(
    @Param("id") positionId: string,
    @Body("departmentId") departmentId: string,
  ) {
    const result = await this.catalog.get("positions", positionId);
    const position = result.data as unknown as {
      departmentId?:
        | Types.ObjectId
        | { _id?: Types.ObjectId | string }
        | string
        | null;
    };
    const reference = position.departmentId;
    if (!reference) {
      return { valid: false, message: "Chức vụ chưa được gán phòng ban" };
    }
    const linkedDepartmentId =
      typeof reference === "string"
        ? reference
        : reference instanceof Types.ObjectId
          ? reference.toHexString()
          : reference._id?.toString();
    if (linkedDepartmentId !== departmentId) {
      return { valid: false, message: "Chức vụ không thuộc phòng ban này" };
    }
    return { valid: true };
  }
}

export { CATALOG_TYPES };
