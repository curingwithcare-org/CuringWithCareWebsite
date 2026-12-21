const isDev = process.env.NODE_ENV !== "production";

// The pages load almost nothing from other domains, so the policy mostly allows only the site's
// own files. The exceptions:
// - Journalism uploads: the browser sends files straight to Vercel Blob's API at
//   vercel.com/api/blob (connect-src). Signing in with Google is a plain redirect, which CSP
//   does not restrict.
// - The competition page (/competition) embeds its registration Google Form in an iframe, so
//   frame-src allows docs.google.com and nothing else. Without a frame-src, default-src 'self'
//   blocks every outside iframe.
// Static pages can't carry nonces, and Next writes a per-build inline bootstrap
// script into each page, so inline scripts are allowed (Next's documented setup for static
// sites). Dev mode also needs eval for fast refresh.
const scriptSrc = `'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`;
// Our Blob store's public host, from the read-write token ("vercel_blob_rw_<storeId>_..."); any
// Vercel Blob host when the token is not set (a local build without the store).
const blobStoreId = (process.env.BLOB_READ_WRITE_TOKEN || "").split("_")[3];
const blobHost = blobStoreId ? `https://${blobStoreId.toLowerCase()}.public.blob.vercel-storage.com` : "https://*.public.blob.vercel-storage.com";
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src ${scriptSrc}`,
  "style-src 'self' 'unsafe-inline'",
  // Card thumbnails and images come straight from the public Blob store; blob: and data: are
  // the in-browser previews on the upload form.
  `img-src 'self' data: blob: ${blobHost}`,
  // pdf.js renders PDF thumbnails in a worker bundled with the site.
  "worker-src 'self'",
  // The registration Google Form embedded on /competition.
  "frame-src https://docs.google.com",
  "font-src 'self'",
  // The trailing slash matters: a CSP path without one must match exactly, and the Blob client
  // calls /api/blob/ and /api/blob/mpu. Files themselves are opened by navigation, not fetch.
  `connect-src 'self' https://vercel.com/api/blob/${isDev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Pages Router server code leaves node_modules unbundled, and Auth.js's ESM build imports
  // "next/server" in a way plain Node cannot resolve. Bundling it makes Next resolve that import.
  transpilePackages: ["next-auth"],
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Pages only: build assets and the research PDFs don't need a policy.
      {
        source: "/((?!_next/static|_next/image|research/|favicon.ico).*)",
        headers: [{ key: "Content-Security-Policy", value: contentSecurityPolicy }],
      },
    ];
  },
  async redirects() {
    return [
      // The 2025 Cancer Awareness & Action Challenge page now lives on the Research hub.
      { source: "/caac", destination: "/research", permanent: true },
      // Branch pages removed when their last chapter closed (Dec 2026).
      { source: "/branches/robbinsville", destination: "/branches", permanent: false },
      { source: "/branches/roanoke", destination: "/branches", permanent: false },
      // The old Ghost blog (blog.curingwithcare.org) is gone; anything that still says /blog lands on Journalism.
      { source: "/blog", destination: "/journalism", permanent: true },
      { source: "/blog/:path*", destination: "/journalism", permanent: true },
    ];
  },
  images: {
    // One quality for every photo, so Vercel makes fewer image variants.
    qualities: [75],
    formats: ["image/avif", "image/webp"],
  },
};

export default nextConfig;
