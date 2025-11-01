/** @type {import('next').NextConfig} */
const nextConfig = {
  // The dev badge covers content in screenshots and adds nothing for contributors.
  devIndicators: false,
  // The Docker image runs the standalone server; local builds keep the default output.
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,
}

export default nextConfig
