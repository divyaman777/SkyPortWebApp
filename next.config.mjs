/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  // Lets phones and tablets on the home network open the dev server; builds ignore it
  allowedDevOrigins: ['192.168.*.*', '*.local'],
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
