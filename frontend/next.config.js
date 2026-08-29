/** @type {import('next').NextConfig} */
const onCloudflare = process.env.CF_PAGES === '1';
const nextConfig = {
  output: 'export',
  images: { unoptimized: true },
  basePath: onCloudflare ? '' : '/fairprice-terminal',
  trailingSlash: true,
};
module.exports = nextConfig;
