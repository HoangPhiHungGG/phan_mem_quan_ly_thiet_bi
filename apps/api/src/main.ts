import { NestFactory } from "@nestjs/core";
import { ValidationPipe, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { json, urlencoded } from "express";
import { AppModule } from "./app.module";
import { detectLANIPs, pickPrimaryLAN } from "./lan-ip-detector";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  const config = app.get(ConfigService);
  const logger = new Logger("Bootstrap");

  // Preview Excel được gửi dưới dạng JSON đã đọc an toàn ở trình duyệt.
  // 15 MB đủ cho tối đa 5.000 dòng nhưng vẫn giữ giới hạn payload rõ ràng.
  app.use(json({ limit: "15mb" }));
  app.use(urlencoded({ extended: true, limit: "1mb" }));

  // Phát hiện địa chỉ IPv4 LAN hiện tại để cấu hình CORS động và hiển thị link truy cập.
  const lanIPs = detectLANIPs();
  const primaryLAN = pickPrimaryLAN(lanIPs);
  const lanOrigin = primaryLAN ? `http://${primaryLAN.address}:3000` : null;

  // CORS - chỉ cho phép origin được cấu hình cùng với IP LAN tự động phát hiện.
  const configuredOrigins = (
    config.get<string>("CORS_ORIGINS") ?? "http://localhost:3000"
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  // Thêm origin Frontend theo IP LAN phát hiện (nếu chưa có) để cho phép máy khách LAN gọi API.
  const corsOrigins = [
    ...new Set([...configuredOrigins, ...(lanOrigin ? [lanOrigin] : [])]),
  ];

  app.enableCors({
    origin: corsOrigins,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    credentials: true,
  });

  // Validation toàn cục
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Swagger / OpenAPI
  const swaggerConfig = new DocumentBuilder()
    .setTitle("PMQLTB - Quản lý thiết bị IT")
    .setDescription(
      "API cho hệ thống quản lý thiết bị IT nội bộ",
    )
    .setVersion("0.1.0")
    .addCookieAuth("pmqltb_session", {
      type: "apiKey",
      in: "cookie",
    })
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup("api/docs", app, document);

  const port = config.get<number>("PORT") ?? 3001;
  await app.listen(port, "0.0.0.0");
  const hostDisplay = primaryLAN ? primaryLAN.address : "localhost";
  logger.log("=" .repeat(40));
  logger.log("      PHAN MEM QUAN LY THIET BI");
  logger.log("=" .repeat(40));
  logger.log("");
  logger.log("FRONTEND:");
  logger.log(`Local:   http://localhost:3000`);
  logger.log(`Network: http://${hostDisplay}:3000`);
  logger.log("");
  logger.log("BACKEND:");
  logger.log(`Local:   http://localhost:${port}`);
  logger.log(`Network: http://${hostDisplay}:${port}`);
  logger.log("");
  logger.log(`Trang truy cập dành cho nhân viên:`);
  logger.log(`http://${hostDisplay}:3000`);
  logger.log("");
  logger.log("Trang thái: SERVER RUNNING");
  logger.log("=" .repeat(40));

  if (lanIPs.length > 1) {
    logger.log("");
    logger.log("Các địa chỉ IP LAN phát hiện được:");
    for (const ip of lanIPs) {
      logger.log(`  ${ip.address} [${ip.interface}]`);
    }
  }
  if (!primaryLAN) {
    logger.warn(
      "CẢNH BÁO: Không tìm thấy địa chỉ IPv4 LAN. Các máy khác trong mạng có thể không truy cập được.",
    );
  }
}

void bootstrap();
