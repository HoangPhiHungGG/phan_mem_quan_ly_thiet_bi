import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import {
  Device,
  DeviceSchema,
  Part,
  PartSchema,
} from "../equipment/equipment.schemas";
import { Warehouse, WarehouseSchema } from "../identity/identity.schemas";
import {
  AssetTransaction,
  AssetTransactionSchema,
  InventoryBalance,
  InventoryBalanceSchema,
  InventoryTransaction,
  InventoryTransactionSchema,
} from "./inventory.schemas";
import { WarehouseViewService } from "./warehouse-view.service";
import { WarehouseViewController } from "./warehouse-view.controller";
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: InventoryBalance.name, schema: InventoryBalanceSchema },
      { name: InventoryTransaction.name, schema: InventoryTransactionSchema },
      { name: AssetTransaction.name, schema: AssetTransactionSchema },
      { name: Part.name, schema: PartSchema },
      { name: Device.name, schema: DeviceSchema },
      { name: Warehouse.name, schema: WarehouseSchema },
    ]),
  ],
  controllers: [WarehouseViewController],
  providers: [WarehouseViewService],
})
export class InventoryModule {}
