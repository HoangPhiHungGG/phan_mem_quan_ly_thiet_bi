"use strict";

/**
 * Phát hiện địa chỉ IPv4 LAN của máy chủ để truy cập qua mạng.
 * Loại trừ: localhost/loopback, Docker, WSL, VirtualBox, Hyper-V, các adapter ảo.
 * Ưu tiên các adapter có trạng thái 'up' và không phải địa chỉ ảo.
 */

const os = require("os");
const net = require("net");

// Các từ khóa cần loại trừ từ tên adapter (không phân biệt hoa thường)
const EXCLUDE_KEYWORDS = [
  "docker",
  "wsl",
  "virtualbox",
  "vbox",
  "hyper-v",
  "vmware",
  "loopback",
  "pseudo-interface",
  "tis adapter",
  "isatap",
  "teredo",
  "bluetooth",
];

function isPrivateIPv4(ip) {
  // Kiểm tra dải private RFC1918: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16
  if (ip.startsWith("10.")) return true;
  if (ip.startsWith("172.")) {
    const parts = ip.split(".");
    const second = Number(parts[1]);
    if (!isNaN(second) && second >= 16 && second <= 31) return true;
  }
  if (ip.startsWith("192.168.")) return true;
  return false;
}

function isLikelyVirtualAdapter(name) {
  const lower = (name || "").toLowerCase();
  return EXCLUDE_KEYWORDS.some((kw) => lower.includes(kw));
}

function detectLANIPs() {
  const interfaces = os.networkInterfaces();
  const results = [];

  for (const [ifaceName, addrs] of Object.entries(interfaces)) {
    if (!addrs) continue;

    for (const addr of addrs) {
      // Chỉ lấy IPv4, không phải internal (loopback), không phải địa chỉ ảo
      if (addr.family !== "IPv4") continue;
      if (addr.internal) continue;
      if (isLikelyVirtualAdapter(ifaceName)) continue;

      const ip = addr.address;

      // Loại trừ 127.0.0.0/8
      if (ip.startsWith("127.")) continue;

      // Kiểm tra định dạng IP hợp lệ
      if (!net.isIPv4(ip)) continue;

      results.push({
        interface: ifaceName,
        address: ip,
        netmask: addr.netmask,
        mac: addr.mac || "unknown",
        isPrivate: isPrivateIPv4(ip),
        isUp: true, // os.networkInterfaces chỉ trả về adapter có địa chỉ, coi như up
      });
    }
  }

  // Sắp xếp: private IP trước, sau đó là public
  results.sort((a, b) => {
    if (a.isPrivate && !b.isPrivate) return -1;
    if (!a.isPrivate && b.isPrivate) return 1;
    return 0;
  });

  return results;
}

function pickPrimaryLAN(ips) {
  if (ips.length === 0) return null;
  // Trả về IP private đầu tiên (thường là LAN chính)
  const privateIP = ips.find((ip) => ip.isPrivate);
  return privateIP || ips[0];
}

module.exports = { detectLANIPs, pickPrimaryLAN, isPrivateIPv4 };

// Chạy trực tiếp nếu được gọi qua node scripts/detect-lan-ip.cjs
if (require.main === module) {
  const ips = detectLANIPs();
  console.log("=== Các địa chỉ IPv4 LAN phát hiện được ===");
  if (ips.length === 0) {
    console.log("(Không tìm thấy địa chỉ IPv4 LAN)");
  } else {
    for (const ip of ips) {
      console.log(
        `  ${ip.address}  [${ip.interface}] ${ip.isPrivate ? "LAN私有" : "Public"}`,
      );
    }
    const primary = pickPrimaryLAN(ips);
    console.log(`\nIP chính:${primary ? ` ${primary.address}` : "(không có)"}`);
  }
}
