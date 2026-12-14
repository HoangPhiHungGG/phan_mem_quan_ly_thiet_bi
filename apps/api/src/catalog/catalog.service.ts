import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import type { OnModuleInit } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Types } from "mongoose";
import type { Model } from "mongoose";
import { AuditService } from "../auth/audit.service";
import type { CurrentActor } from "../auth/auth.types";
import {
  Department,
  RoleAssignment,
  User,
  Warehouse,
} from "../identity/identity.schemas";
import { Device, Part, PartSerial } from "../equipment/equipment.schemas";
import { OperationDocument } from "../operations/operation.schemas";
import {
  DeviceType,
  ComponentType,
  ItemModel,
  Keeper,
  Location,
  Position,
  Supplier,
  Unit,
} from "./catalog.schemas";
import type {
  CatalogType,
  CreateCatalogDto,
  UpdateCatalogDto,
} from "./catalog.dto";
import { DisplayCodeService } from "../display-codes/display-code.service";

/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call */
type AnyModel = Model<any>;

type ReferenceCheck = { model: AnyModel; path: string; label: string };

type CatalogEntry = {
  model: AnyModel;
  label: string;
  codeRequired: boolean;
  searchFields: string[];
  nameField: string;
  populates: { path: string; select: string }[];
  references: ReferenceCheck[];
  modelEntityType?: "DEVICE" | "COMPONENT";
};

@Injectable()
export class CatalogService implements OnModuleInit {
  private readonly logger = new Logger(CatalogService.name);
  constructor(
    @InjectModel(Keeper.name) private readonly keepers: AnyModel,
    @InjectModel(Position.name) private readonly positions: AnyModel,
    @InjectModel(Supplier.name) private readonly suppliers: AnyModel,
    @InjectModel(DeviceType.name) private readonly deviceTypes: AnyModel,
    @InjectModel(ComponentType.name)
    private readonly componentTypes: AnyModel,
    @InjectModel(Unit.name) private readonly units: AnyModel,
    @InjectModel(ItemModel.name) private readonly itemModels: AnyModel,
    @InjectModel(Location.name) private readonly locations: AnyModel,
    @InjectModel(Department.name) private readonly departments: AnyModel,
    @InjectModel(Warehouse.name) private readonly warehouses: AnyModel,
    @InjectModel(Device.name) private readonly devices: AnyModel,
    @InjectModel(Part.name) private readonly parts: AnyModel,
    @InjectModel(PartSerial.name) private readonly partSerials: AnyModel,
    @InjectModel(User.name) private readonly users: AnyModel,
    @InjectModel(RoleAssignment.name)
    private readonly roleAssignments: AnyModel,
    @InjectModel(OperationDocument.name)
    private readonly operations: AnyModel,
    private readonly audit: AuditService,
    private readonly displayCodes: DisplayCodeService,
  ) {}
  private readonly entries: Record<CatalogType, CatalogEntry> = {
    departments: {
      label: "Bộ phận",
      model: this.departments,
      codeRequired: true,
      searchFields: ["code", "name"],
      nameField: "name",
      populates: [
        { path: "parentId", select: "code name" },
        { path: "managerKeeperId", select: "displayName employeeCode" },
      ],
      references: [
        { model: this.users, path: "primaryDepartmentId", label: "tài khoản" },
        { model: this.departments, path: "parentId", label: "bộ phận con" },
        { model: this.warehouses, path: "departmentId", label: "kho" },
        { model: this.devices, path: "departmentId", label: "thiết bị" },
        { model: this.keepers, path: "departmentId", label: "người giữ" },
      ],
    },
    warehouses: {
      label: "Kho",
      model: this.warehouses,
      codeRequired: true,
      searchFields: ["code", "name"],
      nameField: "name",
      populates: [
        { path: "departmentId", select: "code name" },
        { path: "managerKeeperId", select: "displayName employeeCode" },
      ],
      references: [
        { model: this.locations, path: "warehouseId", label: "vị trí" },
        { model: this.devices, path: "warehouseId", label: "thiết bị" },
        {
          model: this.roleAssignments,
          path: "scope.warehouseIds",
          label: "phân quyền",
        },
      ],
    },
    locations: {
      label: "Vị trí",
      model: this.locations,
      codeRequired: true,
      searchFields: ["code", "name"],
      nameField: "name",
      populates: [{ path: "warehouseId", select: "code name" }],
      references: [
        { model: this.devices, path: "locationId", label: "thiết bị" },
        {
          model: this.partSerials,
          path: "locationId",
          label: "linh kiện serial",
        },
      ],
    },
    keepers: {
      label: "Người giữ",
      model: this.keepers,
      codeRequired: false,
      searchFields: ["code", "displayName", "employeeCode", "email"],
      nameField: "displayName",
      populates: [
        { path: "departmentId", select: "code name" },
        { path: "positionId", select: "code name" },
      ],
      references: [
        { model: this.devices, path: "keeperId", label: "thiết bị" },
        {
          model: this.departments,
          path: "managerKeeperId",
          label: "bộ phận (người phụ trách)",
        },
        {
          model: this.operations,
          path: "receiverKeeperId",
          label: "chứng từ",
        },
        {
          model: this.operations,
          path: "senderKeeperId",
          label: "chứng từ",
        },
      ],
    },
    positions: {
      label: "Chức vụ",
      model: this.positions,
      codeRequired: true,
      searchFields: ["code", "name"],
      nameField: "name",
      populates: [{ path: "departmentId", select: "code name" }],
      references: [
        { model: this.keepers, path: "positionId", label: "người giữ" },
      ],
    },
    suppliers: {
      label: "Nhà cung cấp",
      model: this.suppliers,
      codeRequired: true,
      searchFields: ["code", "name"],
      nameField: "name",
      populates: [],
      references: [
        { model: this.devices, path: "supplierId", label: "thiết bị" },
        { model: this.parts, path: "supplierId", label: "linh kiện" },
      ],
    },
    "device-types": {
      label: "Loại thiết bị",
      model: this.deviceTypes,
      codeRequired: true,
      searchFields: ["code", "name"],
      nameField: "name",
      populates: [],
      references: [
        { model: this.devices, path: "deviceTypeId", label: "thiết bị" },
        { model: this.itemModels, path: "deviceTypeId", label: "mã hàng" },
      ],
    },
    "component-types": {
      label: "Loại linh kiện",
      model: this.componentTypes,
      codeRequired: true,
      searchFields: ["code", "name"],
      nameField: "name",
      populates: [],
      references: [
        { model: this.parts, path: "componentTypeId", label: "linh kiện" },
        {
          model: this.itemModels,
          path: "componentTypeId",
          label: "model linh kiện",
        },
      ],
    },
    units: {
      label: "Đơn vị tính",
      model: this.units,
      codeRequired: true,
      searchFields: ["code", "name"],
      nameField: "name",
      populates: [],
      references: [
        { model: this.parts, path: "unitId", label: "linh kiện" },
        { model: this.itemModels, path: "unitId", label: "mã hàng" },
      ],
    },
    "item-models": {
      label: "Model thiết bị",
      model: this.itemModels,
      modelEntityType: "DEVICE",
      codeRequired: true,
      searchFields: ["code", "name"],
      nameField: "name",
      populates: [
        { path: "deviceTypeId", select: "code name" },
        { path: "unitId", select: "code name" },
      ],
      references: [{ model: this.devices, path: "modelId", label: "thiết bị" }],
    },
    "device-models": {
      label: "Model thiết bị",
      model: this.itemModels,
      modelEntityType: "DEVICE",
      codeRequired: true,
      searchFields: ["code", "name"],
      nameField: "name",
      populates: [
        { path: "deviceTypeId", select: "code name" },
        { path: "unitId", select: "code name" },
      ],
      references: [{ model: this.devices, path: "modelId", label: "thiết bị" }],
    },
    "component-models": {
      label: "Model linh kiện",
      model: this.itemModels,
      modelEntityType: "COMPONENT",
      codeRequired: true,
      searchFields: ["code", "name"],
      nameField: "name",
      populates: [
        { path: "componentTypeId", select: "code name" },
        { path: "unitId", select: "code name" },
      ],
      references: [{ model: this.parts, path: "modelId", label: "linh kiện" }],
    },
  };

  private entry(type: string): CatalogEntry {
    if (!Object.prototype.hasOwnProperty.call(this.entries, type)) {
      throw new NotFoundException({ code: "CATALOG_TYPE_NOT_FOUND" });
    }
    return this.entries[type as CatalogType];
  }

  private escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  private async assertRef(
    model: AnyModel,
    id: string,
    code: string,
  ): Promise<void> {
    if (
      !Types.ObjectId.isValid(id) ||
      !(await model.exists({ _id: id, isActive: true }))
    ) {
      throw new BadRequestException({ code });
    }
  }

  private isDuplicate(error: unknown): boolean {
    return (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === 11000
    );
  }

  /**
   * Migration an toàn cho `item_models` cũ: chỉ gán scope khi bản ghi được
   * tham chiếu độc quyền bởi một loại tài sản. Bản ghi dùng chung hoặc chưa có
   * quan hệ được giữ nguyên để quản trị viên phân loại thủ công, không đoán.
   */
  async onModuleInit(): Promise<void> {
    const legacy = await this.itemModels
      .find({ entityType: { $exists: false } })
      .select("_id code")
      .lean()
      .exec();
    for (const model of legacy) {
      const [usedByDevice, usedByPart] = await Promise.all([
        this.devices.exists({ modelId: model._id }),
        this.parts.exists({ modelId: model._id }),
      ]);
      if (usedByDevice && !usedByPart) {
        await this.itemModels.updateOne(
          { _id: model._id, entityType: { $exists: false } },
          { $set: { entityType: "DEVICE" } },
        );
      } else if (usedByPart && !usedByDevice) {
        await this.itemModels.updateOne(
          { _id: model._id, entityType: { $exists: false } },
          { $set: { entityType: "COMPONENT" } },
        );
      } else if (usedByDevice && usedByPart) {
        this.logger.warn(
          `Model ${String(model.code)} đang được cả thiết bị và linh kiện sử dụng; giữ nguyên để phân loại thủ công.`,
        );
      }
    }
  }

  private scopedFilter(entry: CatalogEntry): Record<string, unknown> {
    return entry.modelEntityType ? { entityType: entry.modelEntityType } : {};
  }

  private displayCodeEntity(type: CatalogType): string {
    const entities: Record<CatalogType, string> = {
      departments: "DEPARTMENT",
      warehouses: "WAREHOUSE",
      locations: "LOCATION",
      keepers: "KEEPER",
      positions: "POSITION",
      suppliers: "SUPPLIER",
      "device-types": "DEVICE_TYPE",
      "component-types": "COMPONENT_TYPE",
      "item-models": "DEVICE_MODEL",
      "device-models": "DEVICE_MODEL",
      "component-models": "COMPONENT_MODEL",
      units: "UNIT",
    };
    return entities[type];
  }

  async list(
    type: string,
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
    const entry = this.entry(type);
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const filter: Record<string, unknown> = {};
    Object.assign(filter, this.scopedFilter(entry));
    if (query.isActive === "true") filter.isActive = true;
    if (query.isActive === "false") filter.isActive = false;
    if (["item-models", "device-models"].includes(type) && query.deviceTypeId)
      filter.deviceTypeId = query.deviceTypeId;
    if (type === "component-models" && query.componentTypeId)
      filter.componentTypeId = query.componentTypeId;
    if (type === "keepers" && query.departmentId)
      filter.departmentId = query.departmentId;
    if (type === "keepers" && query.positionId)
      filter.positionId = query.positionId;
    if (type === "keepers" && query.status) filter.status = query.status;
    if (type === "positions" && query.departmentId) {
      if (!Types.ObjectId.isValid(query.departmentId))
        throw new BadRequestException({ code: "DEPARTMENT_REFERENCE_INVALID" });
      filter.departmentId = new Types.ObjectId(query.departmentId);
    }
    if (query.q?.trim()) {
      const pattern = new RegExp(this.escapeRegex(query.q.trim()), "i");
      filter.$or = entry.searchFields.map((field) => ({ [field]: pattern }));
    }
    const itemQuery =
      type === "positions"
        ? entry.model
            .aggregate([
              { $match: filter },
              {
                $addFields: {
                  __numericCode: {
                    $convert: {
                      input: {
                        $arrayElemAt: [
                          { $split: [{ $ifNull: ["$code", ""] }, "T"] },
                          1,
                        ],
                      },
                      to: "long",
                      onError: -1,
                      onNull: -1,
                    },
                  },
                },
              },
              { $sort: { __numericCode: 1, code: 1, _id: 1 } },
              { $skip: (page - 1) * limit },
              { $limit: limit },
              {
                $lookup: {
                  from: "departments",
                  localField: "departmentId",
                  foreignField: "_id",
                  pipeline: [{ $project: { _id: 1, code: 1, name: 1 } }],
                  as: "__department",
                },
              },
              {
                $set: {
                  departmentId: {
                    $ifNull: [
                      { $arrayElemAt: ["$__department", 0] },
                      "$departmentId",
                    ],
                  },
                },
              },
              { $unset: ["__numericCode", "__department"] },
            ])
            .exec()
        : type === "keepers"
          ? entry.model
              .aggregate([
                { $match: filter },
                {
                  $addFields: {
                    __employeeCodeMatch: {
                      $regexFind: {
                        input: {
                          $toUpper: { $ifNull: ["$employeeCode", ""] },
                        },
                        regex: "([0-9]+)$",
                      },
                    },
                  },
                },
                {
                  $addFields: {
                    __numericEmployeeCode: {
                      $convert: {
                        input: {
                          $arrayElemAt: ["$__employeeCodeMatch.captures", 0],
                        },
                        to: "long",
                        onError: -1,
                        onNull: -1,
                      },
                    },
                  },
                },
                {
                  $sort: {
                    __numericEmployeeCode: 1,
                    employeeCode: 1,
                    _id: 1,
                  },
                },
                { $skip: (page - 1) * limit },
                { $limit: limit },
                {
                  $lookup: {
                    from: "departments",
                    localField: "departmentId",
                    foreignField: "_id",
                    pipeline: [{ $project: { _id: 1, code: 1, name: 1 } }],
                    as: "__department",
                  },
                },
                {
                  $lookup: {
                    from: "positions",
                    localField: "positionId",
                    foreignField: "_id",
                    pipeline: [{ $project: { _id: 1, code: 1, name: 1 } }],
                    as: "__position",
                  },
                },
                {
                  $set: {
                    departmentId: {
                      $ifNull: [
                        { $arrayElemAt: ["$__department", 0] },
                        "$departmentId",
                      ],
                    },
                    positionId: {
                      $ifNull: [
                        { $arrayElemAt: ["$__position", 0] },
                        "$positionId",
                      ],
                    },
                  },
                },
                {
                  $unset: [
                    "__employeeCodeMatch",
                    "__numericEmployeeCode",
                    "__department",
                    "__position",
                  ],
                },
              ])
              .exec()
          : entry.model
            .find(filter)
            .populate(entry.populates)
            .sort({ [entry.nameField]: 1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean()
            .exec();
    const [items, total] = await Promise.all([
      itemQuery,
      entry.model.countDocuments(filter).exec(),
    ]);
    return {
      data: items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  async get(type: string, id: string) {
    const entry = this.entry(type);
    if (!Types.ObjectId.isValid(id))
      throw new NotFoundException({ code: "RESOURCE_NOT_FOUND" });
    const item = await entry.model
      .findOne({ _id: id, ...this.scopedFilter(entry) })
      .populate(entry.populates as any)
      .lean()
      .exec();
    if (!item) throw new NotFoundException({ code: "RESOURCE_NOT_FOUND" });
    return { data: item };
  }

  async create(type: string, input: CreateCatalogDto, actor: CurrentActor) {
    const entry = this.entry(type);
    const name = input.name.trim();
    const doc: Record<string, unknown> = { isActive: input.isActive ?? true };
    if (entry.modelEntityType) doc.entityType = entry.modelEntityType;
    const nameField = type === "keepers" ? "displayName" : "name";
    if (
      await entry.model.exists({
        ...this.scopedFilter(entry),
        [nameField]: new RegExp(`^${this.escapeRegex(name)}$`, "i"),
      })
    ) {
      throw new ConflictException({ code: "CATALOG_NAME_EXISTS" });
    }
    if (type === "keepers") {
      doc.displayName = name;
      if (input.employeeCode?.trim())
        doc.employeeCode = input.employeeCode.trim().toUpperCase();
      if (input.phone?.trim()) doc.phone = input.phone.trim();
      if (input.email?.trim()) doc.email = input.email.trim().toLowerCase();
      if (input.note?.trim()) doc.note = input.note.trim();
      if (input.joinedAt) doc.joinedAt = new Date(input.joinedAt);
      if (input.status) doc.status = input.status;
      if (input.departmentId) {
        await this.assertRef(
          this.departments,
          input.departmentId,
          "DEPARTMENT_REFERENCE_INVALID",
        );
        doc.departmentId = input.departmentId;
      }
      if (input.positionId) {
        await this.assertRef(
          this.positions,
          input.positionId,
          "POSITION_REFERENCE_INVALID",
        );
        doc.positionId = input.positionId;
      }
      // Validate position-department consistency for keeper creation
      if (doc.positionId && !doc.departmentId)
        throw new BadRequestException({ code: "DEPARTMENT_REQUIRED" });
      if (doc.positionId && doc.departmentId) {
        const position = await this.positions.findById(doc.positionId).exec();
        if (!position || position.departmentId?.toString() !== input.departmentId) {
          throw new BadRequestException({
            code: "POSITION_DEPARTMENT_MISMATCH",
            message: "Chức vụ không thuộc phòng ban của nhân viên",
          });
        }
      }
    } else {
      doc.name = name;
    }
    if (input.description?.trim()) doc.description = input.description.trim();
    if (type !== "positions" && input.code?.trim())
      doc.code = input.code.trim().toUpperCase();
    else if (entry.codeRequired) {
      if (type === "positions") {
        const highest = await this.positions
          .aggregate([
            { $match: { code: /^T[0-9]+$/i } },
            {
              $project: {
                sequence: {
                  $convert: {
                      input: {
                        $arrayElemAt: [
                          { $split: [{ $toUpper: "$code" }, "T"] },
                          1,
                        ],
                      },
                    to: "long",
                    onError: 0,
                    onNull: 0,
                  },
                },
              },
            },
            { $group: { _id: null, sequence: { $max: "$sequence" } } },
          ])
          .exec();
        doc.code = await this.displayCodes.nextCode(
          "POSITION",
          "T",
          async (code) => Boolean(await this.positions.exists({ code })),
          "T",
          Number(highest[0]?.sequence ?? 0),
        );
      } else {
        doc.code = await this.displayCodes.nextCode(
          this.displayCodeEntity(type as CatalogType),
          name,
          async (code) => Boolean(await entry.model.exists({ code })),
        );
      }
    }

    if (type === "keepers") {
      const highestEmployeeCode = await this.keepers
        .aggregate([
          {
            $match: {
              $or: [
                { employeeCode: /^NV[0-9]+$/i },
                { code: /^NV[0-9]+$/i },
              ],
            },
          },
          {
            $addFields: {
              __employeeCodeMatch: {
                $regexFind: {
                  input: { $toUpper: { $ifNull: ["$employeeCode", ""] } },
                  regex: "^NV([0-9]+)$",
                },
              },
              __legacyCodeMatch: {
                $regexFind: {
                  input: { $toUpper: { $ifNull: ["$code", ""] } },
                  regex: "^NV([0-9]+)$",
                },
              },
            },
          },
          {
            $project: {
              sequence: {
                $max: [
                  {
                    $convert: {
                      input: {
                        $arrayElemAt: ["$__employeeCodeMatch.captures", 0],
                      },
                      to: "long",
                      onError: 0,
                      onNull: 0,
                    },
                  },
                  {
                    $convert: {
                      input: { $arrayElemAt: ["$__legacyCodeMatch.captures", 0] },
                      to: "long",
                      onError: 0,
                      onNull: 0,
                    },
                  },
                ],
              },
            },
          },
          { $group: { _id: null, sequence: { $max: "$sequence" } } },
        ])
        .exec();
      doc.employeeCode = await this.displayCodes.nextCode(
        "KEEPER",
        "",
        async (code) =>
          Boolean(
            await this.keepers.exists({
              $or: [
                { employeeCode: new RegExp(`^${code}$`, "i") },
                { code: new RegExp(`^${code}$`, "i") },
              ],
            }),
          ),
        "NV",
        Number(highestEmployeeCode[0]?.sequence ?? 0),
        3,
      );
    }

    switch (type) {
      case "locations": {
        if (!input.warehouseId)
          throw new BadRequestException({
            code: "WAREHOUSE_REFERENCE_INVALID",
          });
        await this.assertRef(
          this.warehouses,
          input.warehouseId,
          "WAREHOUSE_REFERENCE_INVALID",
        );
        doc.warehouseId = input.warehouseId;
        break;
      }
      case "item-models":
      case "device-models": {
        if (input.deviceTypeId) {
          await this.assertRef(
            this.deviceTypes,
            input.deviceTypeId,
            "DEVICE_TYPE_REFERENCE_INVALID",
          );
          doc.deviceTypeId = input.deviceTypeId;
        }
        if (input.unitId) {
          await this.assertRef(
            this.units,
            input.unitId,
            "UNIT_REFERENCE_INVALID",
          );
          doc.unitId = input.unitId;
        }
        if (input.manufacturer?.trim())
          doc.manufacturer = input.manufacturer.trim();
        break;
      }
      case "component-models": {
        if (input.componentTypeId) {
          await this.assertRef(
            this.componentTypes,
            input.componentTypeId,
            "COMPONENT_TYPE_REFERENCE_INVALID",
          );
          doc.componentTypeId = input.componentTypeId;
        }
        if (input.unitId) {
          await this.assertRef(
            this.units,
            input.unitId,
            "UNIT_REFERENCE_INVALID",
          );
          doc.unitId = input.unitId;
        }
        if (input.manufacturer?.trim())
          doc.manufacturer = input.manufacturer.trim();
        break;
      }
      case "departments": {
        if (input.parentId) {
          await this.assertRef(
            this.departments,
            input.parentId,
            "DEPARTMENT_REFERENCE_INVALID",
          );
          doc.parentId = input.parentId;
        }
        if (input.managerKeeperId) {
          await this.assertRef(
            this.keepers,
            input.managerKeeperId,
            "KEEPER_REFERENCE_INVALID",
          );
          doc.managerKeeperId = input.managerKeeperId;
        }
        break;
      }
      case "positions": {
        if (!input.departmentId)
          throw new BadRequestException({ code: "DEPARTMENT_REQUIRED" });
        await this.assertRef(this.departments, input.departmentId, "DEPARTMENT_REFERENCE_INVALID");
        doc.departmentId = new Types.ObjectId(input.departmentId);
        break;
      }
      case "warehouses": {
        if (input.departmentId) {
          await this.assertRef(
            this.departments,
            input.departmentId,
            "DEPARTMENT_REFERENCE_INVALID",
          );
          doc.departmentId = input.departmentId;
        }
        if (input.managerKeeperId) {
          await this.assertRef(
            this.keepers,
            input.managerKeeperId,
            "KEEPER_REFERENCE_INVALID",
          );
          doc.managerKeeperId = input.managerKeeperId;
        }
        if (input.address?.trim()) doc.address = input.address.trim();
        break;
      }
      case "suppliers": {
        if (input.phone?.trim()) doc.phone = input.phone.trim();
        if (input.email?.trim()) doc.email = input.email.trim().toLowerCase();
        if (input.address?.trim()) doc.address = input.address.trim();
        break;
      }
    }
    try {
      const item = await entry.model.create(doc);
      await this.audit.write({
        actorUserId: actor.userId,
        action: "CATALOG_ITEM_CREATED",
        entityType: type,
        entityId: item._id,
        outcome: "SUCCESS",
        metadata: { name },
      });
      return { data: item.toObject() };
    } catch (error) {
      if (this.isDuplicate(error))
        throw new ConflictException({ code: "CATALOG_CODE_EXISTS" });
      throw error;
    }
  }
  async update(
    type: string,
    id: string,
    input: UpdateCatalogDto,
    actor: CurrentActor,
  ) {
    const entry = this.entry(type);
    if (!Types.ObjectId.isValid(id))
      throw new NotFoundException({ code: "RESOURCE_NOT_FOUND" });
    const update: Record<string, unknown> = {};
    if (type === "positions" && input.code !== undefined)
      throw new BadRequestException({ code: "POSITION_CODE_IMMUTABLE" });
    if (input.isActive !== undefined) update.isActive = input.isActive;
    if (type !== "positions" && input.code?.trim())
      update.code = input.code.trim().toUpperCase();
    if (input.description !== undefined)
      update.description = input.description.trim();
    if (input.name !== undefined) {
      const nameField = type === "keepers" ? "displayName" : "name";
      if (
        await entry.model.exists({
          _id: { $ne: id },
          ...this.scopedFilter(entry),
          [nameField]: new RegExp(
            `^${this.escapeRegex(input.name.trim())}$`,
            "i",
          ),
        })
      ) {
        throw new ConflictException({ code: "CATALOG_NAME_EXISTS" });
      }
      if (type === "keepers") update.displayName = input.name.trim();
      else update.name = input.name.trim();
    }
    if (type === "keepers" || type === "suppliers") {
      if (input.phone !== undefined) update.phone = input.phone.trim();
      if (input.note !== undefined) update.note = input.note.trim();
    }
    if (type === "keepers") {
      if (input.employeeCode !== undefined)
        update.employeeCode =
          input.employeeCode.trim().toUpperCase() || undefined;
      if (input.email !== undefined)
        update.email = input.email.trim().toLowerCase() || undefined;
      if (input.joinedAt !== undefined)
        update.joinedAt = input.joinedAt ? new Date(input.joinedAt) : undefined;
      if (input.status !== undefined) update.status = input.status;
      if (input.departmentId !== undefined) {
        if (input.departmentId) {
          await this.assertRef(
            this.departments,
            input.departmentId,
            "DEPARTMENT_REFERENCE_INVALID",
          );
          update.departmentId = input.departmentId;
        } else update.departmentId = undefined;
      }
      if (input.positionId !== undefined) {
        if (input.positionId) {
          await this.assertRef(
            this.positions,
            input.positionId,
            "POSITION_REFERENCE_INVALID",
          );
          update.positionId = input.positionId;
        } else update.positionId = undefined;
      }
      // Validate position-department consistency
      if (update.positionId && update.departmentId) {
        const position = await this.positions.findById(update.positionId).exec();
        if (!position || position.departmentId?.toString() !== input.departmentId) {
          throw new BadRequestException({
            code: "POSITION_DEPARTMENT_MISMATCH",
            message: "Chức vụ không thuộc phòng ban của nhân viên",
          });
        }
      } else if (update.positionId && !update.departmentId) {
        // Get existing department if not being updated
        const keeper = await this.keepers.findById(id).exec();
        if (keeper?.departmentId) {
          const position = await this.positions.findById(update.positionId).exec();
          if (!position || position.departmentId?.toString() !== keeper.departmentId.toString()) {
            throw new BadRequestException({
              code: "POSITION_DEPARTMENT_MISMATCH",
              message: "Chức vụ không thuộc phòng ban của nhân viên",
            });
          }
        }
      }
      if (input.departmentId !== undefined && update.departmentId && !update.positionId) {
        const keeper = await this.keepers.findById(id).exec();
        if (keeper?.positionId) {
          const position = await this.positions.findById(keeper.positionId).exec();
          if (!position || position.departmentId?.toString() !== input.departmentId)
            update.positionId = undefined;
        }
      }
    }
    if (type === "suppliers") {
      if (input.email !== undefined)
        update.email = input.email.trim().toLowerCase();
      if (input.address !== undefined) update.address = input.address.trim();
    }
    if (type === "positions" && input.departmentId !== undefined) {
      if (!input.departmentId)
        throw new BadRequestException({ code: "DEPARTMENT_REQUIRED" });
      await this.assertRef(this.departments, input.departmentId, "DEPARTMENT_REFERENCE_INVALID");
      update.departmentId = new Types.ObjectId(input.departmentId);
    }
    switch (type) {
      case "locations": {
        if (input.warehouseId) {
          await this.assertRef(
            this.warehouses,
            input.warehouseId,
            "WAREHOUSE_REFERENCE_INVALID",
          );
          update.warehouseId = input.warehouseId;
        }
        break;
      }
      case "item-models":
      case "device-models": {
        if (input.deviceTypeId) {
          await this.assertRef(
            this.deviceTypes,
            input.deviceTypeId,
            "DEVICE_TYPE_REFERENCE_INVALID",
          );
          update.deviceTypeId = input.deviceTypeId;
        }
        if (input.unitId) {
          await this.assertRef(
            this.units,
            input.unitId,
            "UNIT_REFERENCE_INVALID",
          );
          update.unitId = input.unitId;
        }
        if (input.manufacturer !== undefined)
          update.manufacturer = input.manufacturer.trim();
        break;
      }
      case "component-models": {
        if (input.componentTypeId) {
          await this.assertRef(
            this.componentTypes,
            input.componentTypeId,
            "COMPONENT_TYPE_REFERENCE_INVALID",
          );
          update.componentTypeId = input.componentTypeId;
        }
        if (input.unitId) {
          await this.assertRef(
            this.units,
            input.unitId,
            "UNIT_REFERENCE_INVALID",
          );
          update.unitId = input.unitId;
        }
        if (input.manufacturer !== undefined)
          update.manufacturer = input.manufacturer.trim();
        break;
      }
      case "departments": {
        if (input.parentId) {
          if (input.parentId === id)
            throw new BadRequestException({ code: "DEPARTMENT_PARENT_SELF" });
          await this.assertRef(
            this.departments,
            input.parentId,
            "DEPARTMENT_REFERENCE_INVALID",
          );
          update.parentId = input.parentId;
        }
        if (input.managerKeeperId !== undefined) {
          if (input.managerKeeperId) {
            await this.assertRef(
              this.keepers,
              input.managerKeeperId,
              "KEEPER_REFERENCE_INVALID",
            );
            update.managerKeeperId = input.managerKeeperId;
          } else update.managerKeeperId = undefined;
        }
        break;
      }
      case "warehouses": {
        if (input.departmentId !== undefined) {
          if (input.departmentId)
            await this.assertRef(
              this.departments,
              input.departmentId,
              "DEPARTMENT_REFERENCE_INVALID",
            );
          update.departmentId = input.departmentId || undefined;
        }
        if (input.managerKeeperId !== undefined) {
          if (input.managerKeeperId)
            await this.assertRef(
              this.keepers,
              input.managerKeeperId,
              "KEEPER_REFERENCE_INVALID",
            );
          update.managerKeeperId = input.managerKeeperId || undefined;
        }
        if (input.address !== undefined) update.address = input.address.trim();
        break;
      }
    }
    const item: any = await entry.model
      .findOneAndUpdate(
        { _id: id, ...this.scopedFilter(entry) },
        { $set: update },
        { new: true },
      )
      .populate(entry.populates as any)
      .lean()
      .exec();
    if (!item) throw new NotFoundException({ code: "RESOURCE_NOT_FOUND" });
    await this.audit.write({
      actorUserId: actor.userId,
      action: "CATALOG_ITEM_UPDATED",
      entityType: type,
      entityId: item._id,
      outcome: "SUCCESS",
    });
    return { data: item };
  }

  async setStatus(
    type: string,
    id: string,
    isActive: boolean,
    actor: CurrentActor,
  ) {
    const entry = this.entry(type);
    if (!Types.ObjectId.isValid(id))
      throw new NotFoundException({ code: "RESOURCE_NOT_FOUND" });
    const item: any = await entry.model
      .findOneAndUpdate(
        { _id: id, ...this.scopedFilter(entry) },
        { $set: { isActive } },
        { new: true },
      )
      .lean()
      .exec();
    if (!item) throw new NotFoundException({ code: "RESOURCE_NOT_FOUND" });
    await this.audit.write({
      actorUserId: actor.userId,
      action: isActive ? "CATALOG_ITEM_ACTIVATED" : "CATALOG_ITEM_DEACTIVATED",
      entityType: type,
      entityId: item._id,
      outcome: "SUCCESS",
    });
    return { data: item };
  }

  async remove(type: string, id: string, actor: CurrentActor) {
    const entry = this.entry(type);
    if (!Types.ObjectId.isValid(id))
      throw new NotFoundException({ code: "RESOURCE_NOT_FOUND" });
    if (type === "warehouses") {
      const warehouseId = new Types.ObjectId(id);
      const database = this.warehouses.db;
      const counts = await Promise.all([
        database
          .collection("inventory_balances")
          .countDocuments({ warehouseId }),
        database
          .collection("inventory_transactions")
          .countDocuments({ warehouseId }),
        database.collection("inbound_receipts").countDocuments({ warehouseId }),
        database.collection("operations").countDocuments({
          $or: [
            { sourceWarehouseId: warehouseId },
            { destinationWarehouseId: warehouseId },
          ],
        }),
      ]);
      if (counts.some((count) => count > 0))
        throw new ConflictException({
          code: "CATALOG_IN_USE",
          message:
            "Kho đã phát sinh dữ liệu và không thể xóa. Hãy chuyển tài sản sang kho khác và ngừng hoạt động kho.",
        });
    }
    for (const reference of entry.references) {
      const count = await reference.model
        .countDocuments({ [reference.path]: id })
        .exec();
      if (count > 0) {
        throw new ConflictException({
          code: "CATALOG_IN_USE",
          message: `${entry.label} đang được sử dụng trong ${reference.label}; hãy dùng chức năng ngừng sử dụng thay vì xóa.`,
        });
      }
    }
    const result = await entry.model
      .deleteOne({ _id: id, ...this.scopedFilter(entry) })
      .exec();
    if (result.deletedCount === 0)
      throw new NotFoundException({ code: "RESOURCE_NOT_FOUND" });
    await this.audit.write({
      actorUserId: actor.userId,
      action: "CATALOG_ITEM_DELETED",
      entityType: type,
      entityId: new Types.ObjectId(id),
      outcome: "SUCCESS",
    });
    return { data: { id } };
  }
}
