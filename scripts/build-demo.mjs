import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';

const versionTag = process.argv[2] || 'v2';
const artifactDir =
  process.argv[3] ||
  '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/824567f3-b5eb-4098-8503-bafe024409dc';

const js = readFileSync(resolve('dist-demo/bundle.js'), 'utf8').replace(/<\/script>/gi, '<\\/script>');
const css = readFileSync(resolve('dist-demo/bundle.css'), 'utf8');
const svgRaw = readFileSync(resolve('public/icons/icon.svg'), 'utf8');
const svgDataUri = `data:image/svg+xml;base64,${Buffer.from(svgRaw).toString('base64')}`;

// Build compact inline WebP data-URIs for all 20 stage backgrounds so the standalone single-file embed displays every stage's comic backdrop immediately
let bgMapJson = '{}';
if (existsSync(resolve('public/backgrounds/stage-01.webp'))) {
  try {
    bgMapJson = execFileSync(
      'python3',
      [
        '-c',
        `import base64, io, json
from pathlib import Path
from PIL import Image
out = {}
for i in range(1, 21):
    p = Path(f"public/backgrounds/stage-{i:02d}.webp")
    if not p.exists(): continue
    im = Image.open(p).convert("RGB").resize((640, 360), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, format="WEBP", quality=58, method=6)
    out[i] = "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
print(json.dumps(out))`,
      ],
      { encoding: 'utf8', maxBuffer: 25 * 1024 * 1024 },
    ).trim();
  } catch (err) {
    console.warn('Warning: could not compress inline backgrounds for demo:', err);
  }
}

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
    <title>Cartoon Wars — Live Preview (${versionTag})</title>
    <link rel="icon" type="image/svg+xml" href="${svgDataUri}" />
    <style>
${css}
/* Explicit embed height so inline chat iframes never collapse to 0px */
html, body, #root, .app-shell {
  height: 680px !important;
  min-height: 680px !important;
  max-height: 680px !important;
}
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script>window.__CARTOON_WARS_BG_MAP__ = ${bgMapJson};</script>
    <script>${js}</script>
  </body>
</html>
`;

const outHtmlPath = resolve(artifactDir, `cartoon-wars_${versionTag}.html`);
const outMetaPath = `${outHtmlPath}.metadata.json`;
mkdirSync(dirname(outHtmlPath), { recursive: true });
writeFileSync(outHtmlPath, html, 'utf8');
writeFileSync(
  outMetaPath,
  JSON.stringify(
    {
      artifactType: 'ARTIFACT_TYPE_OTHER',
      summary: `Cartoon Wars (${versionTag}) self-contained interactive HTML5 Canvas live preview with all 20 comic-book stage backgrounds, multi-genre music, and upgraded combat.`,
      updatedAt: new Date().toISOString(),
      userFacing: true,
    },
    null,
    2,
  ),
  'utf8',
);

console.log(`Built standalone live preview: ${outHtmlPath} (${Math.round(html.length / 1024)} KB)`);
