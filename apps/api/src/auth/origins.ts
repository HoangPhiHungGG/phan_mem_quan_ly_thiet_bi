import { detectLANIPs } from "../lan-ip-detector";

export function getAllowedOrigins(
  configuredOrigins?: string,
  lanAddresses: string[] = detectLANIPs().map(({ address }) => address),
): string[] {
  const configured = (configuredOrigins ?? "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const lanOrigins = lanAddresses.map((address) => `http://${address}:3000`);
  return [...new Set([...configured, ...lanOrigins])];
}
