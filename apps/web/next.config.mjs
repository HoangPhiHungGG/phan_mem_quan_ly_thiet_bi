import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
};

const configureNext = (phase) => ({
  ...nextConfig,
  // Keep builds and browser checks from overwriting a running dev server.
  distDir:
    process.env.NEXT_DIST_DIR ??
    (phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next"),
  // Lắng nghe trên tất cả các interface để cho phép truy cập qua mạng LAN.
  // Dev server của Next.js sẽ bind 0.0.0.0 khi chạy qua `next dev -H 0.0.0.0 -p 3000`.
  server: {
    host: process.env.HOSTNAME ?? "0.0.0.0",
    port: parseInt(process.env.PORT ?? "3000", 10),
  },
});

export default configureNext;
