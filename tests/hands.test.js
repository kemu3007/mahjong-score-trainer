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

test("ロンとツモの両方を収録している", () => {
  assert.ok(hands.some((hand) => hand.isTsumo));
  assert.ok(hands.some((hand) => !hand.isTsumo));
});

test("同じ牌姿でロンとツモの点数が変わる比較問題を100組以上収録している", () => {
  const pairs = new Map();
  for (const hand of hands) {
    if (!hand.pairId) continue;
    if (!pairs.has(hand.pairId)) pairs.set(hand.pairId, []);
    pairs.get(hand.pairId).push(hand);
  }

  assert.ok(pairs.size >= 100, `比較問題: ${pairs.size}組`);
  for (const [pairId, pair] of pairs) {
    assert.equal(pair.length, 2, pairId);
    assert.notEqual(pair[0].isTsumo, pair[1].isTsumo, pairId);
    assert.deepEqual(
      [...pair[0].concealed].sort((a, b) => a - b),
      [...pair[1].concealed].sort((a, b) => a - b),
      pairId
    );
    assert.deepEqual(
      pair[0].melds.map((meld) => ({ type: meld.type, tiles: meld.tiles, opened: meld.opened })),
      pair[1].melds.map((meld) => ({ type: meld.type, tiles: meld.tiles, opened: meld.opened })),
      pairId
    );
    assert.notEqual(
      scoring.calculateScore({
        han: pair[0].han,
        fu: pair[0].fu,
        player: pair[0].seatWind === 27 ? "parent" : "child",
        method: pair[0].isTsumo ? "tsumo" : "ron"
      }).total,
      scoring.calculateScore({
        han: pair[1].han,
        fu: pair[1].fu,
        player: pair[1].seatWind === 27 ? "parent" : "child",
        method: pair[1].isTsumo ? "tsumo" : "ron"
      }).total,
      pairId
    );
  }
});

test("各牌姿は槓の数に応じた枚数で、和了牌と役が正しい", () => {
  for (const hand of hands) {
    const allTiles = [
      ...hand.concealed,
      ...hand.melds.flatMap((meld) => meld.tiles)
    ];
    const kanCount = hand.melds.filter((meld) => meld.type === "kan").length;
    assert.equal(allTiles.length, 14 + kanCount, hand.id);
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

test("チー・ポン・暗槓・明槓・三槓子・四槓子・槍槓を収録している", () => {
  const stats = {
    chi: 0,
    pon: 0,
    openKan: 0,
    closedKan: 0,
    sanKantsu: 0,
    suuKantsu: 0,
    chankan: 0
  };

  for (const hand of hands) {
    for (const meld of hand.melds) {
      if (meld.type === "sequence") stats.chi += 1;
      if (meld.type === "triplet") stats.pon += 1;
      if (meld.type === "kan") {
        if (meld.opened) stats.openKan += 1;
        else stats.closedKan += 1;
      }
    }
    if (hand.yaku.some((yaku) => yaku.name === "San Kantsu")) stats.sanKantsu += 1;
    if (hand.yaku.some((yaku) => yaku.name === "Suu Kantsu")) stats.suuKantsu += 1;
    if (hand.yaku.some((yaku) => yaku.name === "Chankan")) stats.chankan += 1;
  }

  assert.ok(stats.chi >= 100, `チー: ${stats.chi}`);
  assert.ok(stats.pon >= 100, `ポン: ${stats.pon}`);
  assert.ok(stats.openKan >= 50, `明槓: ${stats.openKan}`);
  assert.ok(stats.closedKan >= 50, `暗槓: ${stats.closedKan}`);
  assert.ok(stats.sanKantsu >= 5, `三槓子: ${stats.sanKantsu}`);
  assert.ok(stats.suuKantsu >= 3, `四槓子: ${stats.suuKantsu}`);
  assert.ok(stats.chankan >= 5, `槍槓: ${stats.chankan}`);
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

// 4面子1雀頭に分解できるか（counts は34種類の枚数、needMelds は残りの面子数）
function canFormMelds(counts, needMelds) {
  const first = counts.findIndex((count) => count > 0);
  if (first === -1) return needMelds === 0;
  if (needMelds === 0) return false;

  if (counts[first] >= 3) {
    counts[first] -= 3;
    const ok = canFormMelds(counts, needMelds - 1);
    counts[first] += 3;
    if (ok) return true;
  }

  const isSuit = first < 27;
  const rank = first % 9;
  if (isSuit && rank <= 6 && counts[first + 1] > 0 && counts[first + 2] > 0) {
    counts[first] -= 1;
    counts[first + 1] -= 1;
    counts[first + 2] -= 1;
    const ok = canFormMelds(counts, needMelds - 1);
    counts[first] += 1;
    counts[first + 1] += 1;
    counts[first + 2] += 1;
    if (ok) return true;
  }
  return false;
}

function isWinningShape(concealed, meldCount) {
  const counts = Array(34).fill(0);
  for (const tile of concealed) counts[tile] += 1;
  const needMelds = 4 - meldCount;

  for (let pair = 0; pair < 34; pair += 1) {
    if (counts[pair] < 2) continue;
    counts[pair] -= 2;
    const ok = canFormMelds(counts, needMelds);
    counts[pair] += 2;
    if (ok) return true;
  }

  if (meldCount === 0) {
    const pairs = counts.filter((count) => count === 2).length;
    if (pairs === 7) return true;

    const terminals = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
    if (
      terminals.every((tile) => counts[tile] >= 1) &&
      terminals.reduce((sum, tile) => sum + counts[tile], 0) === 14
    ) {
      return true;
    }
  }
  return false;
}

test("すべての牌姿が和了形になっている（和了牌を含めて4面子1雀頭・七対子・国士無双）", () => {
  const notWinning = hands.filter(
    (hand) => !isWinningShape(hand.concealed, hand.melds.length)
  );
  assert.equal(
    notWinning.length,
    0,
    `和了形でない牌姿: ${notWinning.map((hand) => hand.id).join(", ")}`
  );
});

test("和了形の判定は和了していない牌姿を正しく弾く", () => {
  // 3萬を4萬に替えると和了形にならない
  const broken = [3, 3, 4, 4, 5, 13, 13, 14, 15, 16, 19, 20, 21, 3];
  assert.equal(isWinningShape(broken, 0), false);
  // 正しい形（4455萬6萬 55筒 678筒 234索 + 3萬）
  const winning = [3, 3, 4, 4, 5, 13, 13, 14, 15, 16, 19, 20, 21, 2];
  assert.equal(isWinningShape(winning, 0), true);
});
