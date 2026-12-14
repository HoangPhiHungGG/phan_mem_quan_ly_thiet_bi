import { getAllowedOrigins } from "./origins";

describe("getAllowedOrigins", () => {
  it("combines configured origins with every detected LAN address", () => {
    expect(
      getAllowedOrigins("http://localhost:3000,http://example.test:3000", [
        "192.168.1.20",
        "172.10.10.64",
      ]),
    ).toEqual([
      "http://localhost:3000",
      "http://example.test:3000",
      "http://192.168.1.20:3000",
      "http://172.10.10.64:3000",
    ]);
  });

  it("removes duplicate origins", () => {
    expect(
      getAllowedOrigins("http://192.168.1.20:3000", ["192.168.1.20"]),
    ).toEqual(["http://192.168.1.20:3000"]);
  });

  it("retains localhost as the default when no origin is configured", () => {
    expect(getAllowedOrigins(undefined, [])).toEqual([
      "http://localhost:3000",
    ]);
  });
});
