/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      { source: "/tvs", destination: "/shop", permanent: true },
      { source: "/tvs/admin", destination: "/shop/admin", permanent: true },
      { source: "/tvs/admin/:path*", destination: "/shop/admin/:path*", permanent: true },
    ];
  },
};

module.exports = nextConfig;
