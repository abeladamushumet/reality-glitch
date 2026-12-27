# Deployment

The production build is a folder of static files. It needs no server code, database or environment variables.

## Build

```bash
npm ci
npm run check
npm run build
npm run preview   # serves dist at http://localhost:4173
```

`dist` is about 25 MB: 11 MB of WebAssembly, 8 MB of models, and the demo media. A visitor who only opens the landing page loads neither the models nor the WebAssembly.

## Hosting requirements

- **HTTPS.** Browsers allow camera access only on secure pages. `localhost` is the only exception.
- **MIME types.** `.wasm` must be served as `application/wasm`, `.js` as `text/javascript`. `.task` and `.tflite` may be `application/octet-stream`.
- **Compression.** Enable Brotli or gzip for `.wasm`.
- **Caching.** Files in `assets/` have a hash in their name and can be cached for a year. Keep `index.html` uncached.

Paths are relative, so the application also works in a subfolder. Routes use the URL hash, so no rewrite rules are needed.

## Headers

The build contains a content security policy as a `<meta>` tag. If your host lets you set headers, add these:

```text
Permissions-Policy: camera=(self), microphone=()
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
```

To show the studio in an `<iframe>`, the embedding page must add `allow="camera"`.

## Static hosts

| Host             | Build command   | Output folder                         |
| ---------------- | --------------- | ------------------------------------- |
| Vercel           | `npm run build` | `dist`                                |
| Netlify          | `npm run build` | `dist`                                |
| Cloudflare Pages | `npm run build` | `dist`                                |
| GitHub Pages     | `npm run build` | Upload `dist` with the Pages workflow |

These settings follow from the build output. No deployment has been made or tested.

## After deploying

1. Open the page over HTTPS and turn on the camera.
2. In the developer tools, check that no request goes to another origin.
3. Record a short clip and download it.
