import * as os from "os";
import * as net from "net";

/**
 * Phát hiện địa chỉ IPv4 LAN của máy chủ để truy cập qua mạng.
 * Loại trừ: localhost/loopback, Docker, WSL, VirtualBox, Hyper-V, các adapter ảo.
 * Ưu tiên các adapter có địa chỉ private (RFC1918).
 */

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
  "vethernet", // Hyper-V virtual switch - thường không phải LAN thực tế
];

export interface LANIPInfo {
  interface: string;
  address: string;
  netmask: string;
  mac: string;
  isPrivate: boolean;
}

function isPrivateIPv4(ip: string): boolean {
  if (ip.startsWith("10.")) return true;
  if (ip.startsWith("172.")) {
    const parts = ip.split(".");
    const second = Number(parts[1]);
    if (!isNaN(second) && second >= 16 && second <= 31) return true;
  }
  if (ip.startsWith("192.168.")) return true;
  return false;
}

function isLikelyVirtualAdapter(name: string): boolean {
  const lower = (name || "").toLowerCase();
  return EXCLUDE_KEYWORDS.some((kw) => lower.includes(kw));
}

export function detectLANIPs(): LANIPInfo[] {
  const interfaces = os.networkInterfaces();
  const results: LANIPInfo[] = [];

  for (const [ifaceName, addrs] of Object.entries(interfaces)) {
    if (!addrs) continue;

    for (const addr of addrs) {
      if (addr.family !== "IPv4") continue;
      if (addr.internal) continue;
      if (isLikelyVirtualAdapter(ifaceName)) continue;

      const ip = addr.address;
      if (ip.startsWith("127.")) continue;
      if (!net.isIPv4(ip)) continue;

      results.push({
        interface: ifaceName,
        address: ip,
        netmask: addr.netmask,
        mac: addr.mac ?? "unknown",
        isPrivate: isPrivateIPv4(ip),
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

export function pickPrimaryLAN(ips: LANIPInfo[]): LANIPInfo | null {
  if (ips.length === 0) return null;
  const privateIP = ips.find((ip) => ip.isPrivate);
  return privateIP ?? ips[0];
}
