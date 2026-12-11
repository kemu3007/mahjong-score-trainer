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