const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const scoring = require("../scoring.js");

function loadWindowScript(path) {
  const context = { window: {} };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path, "utf8"), context);
  return context.window;
}

const { MahjongHands: hands } = loadWindowScript("hands.js");
const { MahjongYakuGuide: guide } = loadWindowScript("yaku-data.js");
const yakuKeys = new Set(guide.map((entry) => entry.key));

function ceil100(value) {
  return Math.ceil(value / 100) * 100;
}

function expectedTotal(han, fu, player, method) {
  let base;
  if (han >= 26) base = 8000 * Math.floor(han / 13);
  else if (han >= 13) base = 8000;
  else if (han >= 11) base = 6000;
  else if (han >= 8) base = 4000;
  else if (han >= 6) base = 3000;
  else if (han >= 5) base = 2000;
  else base = Math.min(fu * 2 ** (han + 2), 2000);

  if (method === "ron") {
    return ceil100(base * (player === "parent" ? 6 : 4));
  }
  if (player === "parent") {
    return ceil100(base * 2) * 3;
  }
  return ceil100(base) * 2 + ceil100(base * 2);
}

test("牌姿問題は1,000問以上あり、IDが一意", () => {
  assert.ok(hands.length >= 1000);
  assert.equal(new Set(hands.map((hand) => hand.id)).size, hands.length);
});

test("各牌姿は14枚以内で、和了牌と役が正しい", () => {
  for (const hand of hands) {
    const allTiles = [
      ...hand.concealed,
      ...hand.melds.flatMap((meld) => meld.tiles)
    ];
    assert.equal(allTiles.length, 14, hand.id);
    assert.equal(hand.concealed[hand.winIndex], hand.winTile, hand.id);

    const counts = new Map();
    for (const tile of allTiles) {
      counts.set(tile, (counts.get(tile) || 0) + 1);
    }
    assert.ok([...counts.values()].every((count) => count <= 4), hand.id);
    assert.ok(hand.yaku.length > 0, hand.id);
    assert.equal(
      hand.yaku.reduce((sum, yaku) => sum + yaku.han, 0),
      hand.han,
      hand.id
    );
  }
});

test("牌姿の役名はすべて役図鑑に対応している", () => {
  const missing = new Set();
  for (const hand of hands) {
    for (const yaku of hand.yaku) {
      if (!yakuKeys.has(yaku.name)) missing.add(yaku.name);
    }
  }
  assert.deepEqual([...missing], []);
});

test("牌姿の点数は翻・符から独立実装で再計算した値と一致する", () => {
  for (const hand of hands) {
    const player = hand.seatWind === 27 ? "parent" : "child";
    const method = hand.isTsumo ? "tsumo" : "ron";
    const result = scoring.calculateScore({
      han: hand.han,
      fu: hand.fu,
      player,
      method
    });
    assert.equal(
      result.total,
      expectedTotal(hand.han, hand.fu, player, method),
      `${hand.id}: ${hand.han}翻 ${hand.fu}符`
    );
  }
});

test("役図鑑は主要な役と説明を収録している", () => {
  assert.ok(guide.length >= 50);
  assert.ok(yakuKeys.has("Chiitoitsu"));
  assert.ok(yakuKeys.has("Kokushi Musou"));
  assert.ok(guide.every((entry) => entry.name && entry.condition));
});