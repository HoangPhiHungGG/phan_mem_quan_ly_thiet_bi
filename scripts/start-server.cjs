"use strict";

/**
 * Script khởi động thống nhất cho phần mềm Quản lý thiết bị qua mạng LAN.
 * - Khởi động Backend (NestJS) trên 0.0.0.0:3001
 * - Khởi động Frontend (Next.js) trên 0.0.0.0:3000
 * - Phát hiện IPv4 LAN tự động và hiển thị link truy cập
 * - Tự động mở trình duyệt trên máy chủ
 *
 * Sử dụng: node scripts/start-server.cjs
 */

const { spawn } = require("child_process");
const { detectLANIPs, pickPrimaryLAN } = require("./detect-lan-ip");

const ROOT = process.cwd();
const API_PORT = 3001;
const WEB_PORT = 3000;

function log(msg) {
  console.log(msg);
}

function logSection(title) {
  log("");
  log("=".repeat(50));
  log(title);
  log("=".repeat(50));
}

function openBrowser(url) {
  const platform = process.platform;
  let cmd;
  if (platform === "win32") {
    cmd = `start "" "${url}"`;
  } else if (platform === "darwin") {
    cmd = `open "${url}"`;
  } else {
    cmd = `xdg-open "${url}"`;
  }
  require("child_process").exec(cmd, (err) => {
    if (err) log(`Không thể tự động mở trình duyệt: ${err.message}`);
  });
}

async function main() {
  // Phát hiện IP LAN
  const lanIPs = detectLANIPs();
  const primaryLAN = pickPrimaryLAN(lanIPs);
  const hostDisplay = primaryLAN ? primaryLAN.address : "localhost";
  const lanOrigin = primaryLAN ? `http://${primaryLAN.address}:${WEB_PORT}` : null;

  logSection("KHOI DONG PHAN MEM QUAN LY THIET BI");

  log("");
  log("Phat hien IP LAN...");
  if (lanIPs.length === 0) {
    log("  Canh bao: Khong tim thay dia chi IPv4 LAN.");
  } else {
    for (const ip of lanIPs) {
      log(`  Tim thay: ${ip.address} [${ip.interface}]`);
    }
  }

  log("");
  log("Khoi dong Backend (NestJS) tren 0.0.0.0:${API_PORT}...");
  const apiProcess = spawn(
    process.execPath,
    [require.resolve("nest-cli/cli.js"), "start", "--watch"],
    {
      cwd: `${ROOT}/apps/api`,
      env: {
        ...process.env,
        PORT: String(API_PORT),
        CORS_ORIGINS: [
          "http://localhost:3000",
          lanOrigin,
        ].filter(Boolean).join(","),
      },
      stdio: "inherit",
      shell: true,
    },
  );

  log("");
  log("Khoi dong Frontend (Next.js) tren 0.0.0.0:${WEB_PORT}...");
  const webProcess = spawn(
    process.execPath,
    [require.resolve("next/dist/bin/next"), "dev", "-H", "0.0.0.0", "-p", String(WEB_PORT)],
    {
      cwd: `${ROOT}/apps/web`,
      env: {
        ...process.env,
        PORT: String(WEB_PORT),
        HOSTNAME: "0.0.0.0",
      },
      stdio: "inherit",
      shell: true,
    },
  );

  // Đợi một khoảng để server khởi động rồi hiển thị thông tin
  setTimeout(() => {
    logSection("THONG TIN TRUY CAP");
    log("");
    log("FRONTEND:");
    log(`  Local:   http://localhost:${WEB_PORT}`);
    log(`  Network: http://${hostDisplay}:${WEB_PORT}`);
    log("");
    log("BACKEND:");
    log(`  Local:   http://localhost:${API_PORT}`);
    log(`  Network: http://${hostDisplay}:${API_PORT}`);
    log("");
    log("Trang truy cap dung cho nhan vien:");
    log(`  http://${hostDisplay}:${WEB_PORT}`);
    log("");
    log("Trang thai: SERVER RUNNING");
    log("=".repeat(50));
    log("");
    log("Lưu ý: Các máy khác trong cùng mạng LAN có thể truy cập qua địa chỉ Network ở trên.");
    log("Nếu không kết nối được, hãy kiểm tra Windows Firewall cho phép cổng 3000 và 3001.");
    log("");

    // Tự động mở trình duyệt trên máy chủ
    const openUrl = `http://localhost:${WEB_PORT}`;
    log(`Mo trinh duyet: ${openUrl}`);
    openBrowser(openUrl);
  }, 5000);

  // Xử lý khi tắt script
  process.on("SIGINT", () => {
    log("\nDang dung tat cac dich vu...");
    apiProcess.kill("SIGINT");
    webProcess.kill("SIGINT");
    process.exit(0);
  });

  process.on("SIGTERM", () => {
    apiProcess.kill("SIGTERM");
    webProcess.kill("SIGTERM");
    process.exit(0);
  });

  apiProcess.on("exit", (code) => {
    log(`Backend thoát với mã: ${code}`);
    webProcess.kill();
    process.exit(code ?? 0);
  });

  webProcess.on("exit", (code) => {
    log(`Frontend thoát với mã: ${code}`);
    apiProcess.kill();
    process.exit(code ?? 0);
  });
}

main().catch((err) => {
  console.error("Lỗi khởi động:", err);
  process.exit(1);
});
