const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function loadTileRenderer() {
  const context = { window: {} };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync("tile-renderer.js", "utf8"), context);
  return context.window.MahjongTile;
}

test("麻雀王国の牌画像34種類をローカルに同梱している", () => {
  const tiles = loadTileRenderer();
  const files = [];
  for (let tile = 0; tile < 34; tile += 1) {
    const file = tiles.fileFor(tile);
    assert.ok(file.endsWith(".gif"));
    assert.ok(fs.existsSync(`assets/tiles/${file}`), file);
    files.push(file);
  }
  assert.equal(new Set(files).size, 34);
  assert.ok(fs.existsSync("assets/tiles/SOURCE.md"));
});

test("PWA のマニフェストとオフライン用キャッシュ対象がそろっている", () => {
  const manifest = JSON.parse(fs.readFileSync("manifest.webmanifest", "utf8"));
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "./");
  for (const icon of manifest.icons) {
    assert.ok(fs.existsSync(icon.src), icon.src);
  }
  assert.ok(manifest.icons.some((icon) => icon.sizes === "512x512"));
  assert.ok(manifest.icons.some((icon) => icon.sizes === "192x192"));

  const sw = fs.readFileSync("sw.js", "utf8");
  for (const file of ["index.html", "styles.css", "app.js", "scoring.js", "hands.js", "yaku-data.js", "tile-renderer.js"]) {
    assert.ok(sw.includes(`"${file}"`), file);
    assert.ok(fs.existsSync(file), file);
  }

  const html = fs.readFileSync("index.html", "utf8");
  assert.ok(html.includes('rel="manifest"'));
  assert.ok(html.includes("viewport-fit=cover"));
});
