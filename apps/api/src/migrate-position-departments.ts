import { ConfigModule } from "@nestjs/config";
import { Connection, createConnection } from "mongoose";

const TARGETS = [
  { code: "T0001", position: "Trưởng Phòng IT", department: "IT" },
  { code: "T0003", position: "Trưởng Phòng Nhân Sự", department: "Nhân Sự" },
  {
    code: "T0002",
    position: "Trưởng Phòng Tài Chính Kế Toán",
    department: "Tài Chính Kế Toán",
  },
] as const;

async function migrate(connection: Connection, apply: boolean) {
  const departments = connection.collection("departments");
  const positions = connection.collection("positions");
  const plan = [] as Array<{
    code: string;
    position: string;
    department: string;
    positionId: string;
    departmentId: string;
    currentDepartmentId?: string;
    currentDepartmentObjectId?: unknown;
    positionObjectId: unknown;
    departmentObjectId: unknown;
  }>;

  // Resolve every reference before writing anything. Ambiguous or missing data
  // aborts the migration, and this script never creates department records.
  for (const target of TARGETS) {
    const departmentMatches = await departments
      .find({ name: new RegExp(`^\\s*(?:Phòng\\s+)?${target.department}\\s*$`, "i") })
      .toArray();
    if (departmentMatches.length !== 1)
      throw new Error(
        `${target.department}: expected exactly one existing department, found ${departmentMatches.length}; no changes applied.`,
      );
    const positionMatches = await positions
      .find({ code: target.code })
      .toArray();
    if (positionMatches.length !== 1)
      throw new Error(
        `${target.code}: expected exactly one position, found ${positionMatches.length}; no changes applied.`,
      );
    const [department] = departmentMatches;
    const [position] = positionMatches;
    plan.push({
      code: target.code,
      position: target.position,
      department: String(department.name),
      positionId: String(position._id),
      departmentId: String(department._id),
      currentDepartmentId: position.departmentId?.toString(),
      currentDepartmentObjectId: position.departmentId,
      positionObjectId: position._id,
      departmentObjectId: department._id,
    });
  }

  if (apply) {
    for (const item of plan) {
      if (item.currentDepartmentId === item.departmentId) continue;
      const result = await positions.updateOne(
        {
          _id: item.positionObjectId,
          code: item.code,
          ...(item.currentDepartmentObjectId == null
            ? { departmentId: { $in: [null] } }
            : { departmentId: item.currentDepartmentObjectId }),
        },
        { $set: { departmentId: item.departmentObjectId } },
      );
      if (result.modifiedCount !== 1)
        throw new Error(`${item.code} changed during migration; stopped safely.`);
    }
  }
  return plan.map(({ currentDepartmentId, positionObjectId: _positionId, departmentObjectId: _departmentId, currentDepartmentObjectId: _oldDepartmentId, ...item }) => ({
    ...item,
    previousDepartmentId: currentDepartmentId,
    changed: currentDepartmentId !== item.departmentId,
  }));
}

async function main() {
  await ConfigModule.forRoot({ envFilePath: [".env", "../../.env"] });
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is required");
  const apply = process.argv.includes("--apply");
  const connection = await createConnection(uri, {
    serverSelectionTimeoutMS: 5_000,
  }).asPromise();
  try {
    const result = await migrate(connection, apply);
    process.stdout.write(
      `${JSON.stringify({ mode: apply ? "APPLY" : "DRY_RUN", result }, null, 2)}\n`,
    );
  } finally {
    await connection.close();
  }
}

if (require.main === module) {
  void main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
}

export { migrate };
