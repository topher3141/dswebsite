/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      { source: "/tvs", destination: "/shop", permanent: true },
    ];
  },
};

module.exports = nextConfig;
