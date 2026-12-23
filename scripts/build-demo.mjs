import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const versionTag = process.argv[2] || 'v1';
const artifactDir =
  process.argv[3] ||
  '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/824567f3-b5eb-4098-8503-bafe024409dc';

const js = readFileSync(resolve('dist-demo/bundle.js'), 'utf8').replace(/<\/script>/gi, '<\\/script>');
const css = readFileSync(resolve('dist-demo/bundle.css'), 'utf8');
const svgRaw = readFileSync(resolve('public/icons/icon.svg'), 'utf8');
const svgDataUri = `data:image/svg+xml;base64,${Buffer.from(svgRaw).toString('base64')}`;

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
      summary: `Cartoon Wars (${versionTag}) self-contained interactive HTML5 Canvas live preview.`,
      updatedAt: new Date().toISOString(),
      userFacing: true,
    },
    null,
    2,
  ),
  'utf8',
);

console.log(`Built standalone live preview: ${outHtmlPath} (${Math.round(html.length / 1024)} KB)`);
