const test = require("node:test");
const assert = require("node:assert/strict");
const {
  FU_VALUES,
  calculateScore,
  createQuestionBank,
  getCalculationSteps,
  getQuestionLabel,
  getBaseInfo,
  isValidQuestion,
  parseAnswer
} = require("../scoring.js");

function ron(han, fu, player = "child") {
  return calculateScore({ han, fu, player, method: "ron" }).total;
}

function tsumo(han, fu, player = "child") {
  return calculateScore({ han, fu, player, method: "tsumo" }).payments;
}

test("問題は534通りで、IDと問題番号が一意", () => {
  const questions = createQuestionBank();
  assert.equal(questions.length, 534);
  assert.equal(new Set(questions.map((question) => question.id)).size, 534);
  assert.deepEqual(
    questions.map((question) => question.number),
    Array.from({ length: 534 }, (_, index) => index + 1)
  );
  assert.equal(questions[0].id, "child-ron-1-30");
  assert.ok(questions.every((question) => isValidQuestion(question)));
});

test("実戦で成立しない翻・符の組み合わせを出題しない", () => {
  const ids = new Set(createQuestionBank().map((question) => question.id));
  for (const id of [
    "child-ron-1-20",
    "child-ron-1-25",
    "child-ron-1-110",
    "child-tsumo-1-20",
    "child-tsumo-2-25",
    "parent-ron-2-20",
    "parent-tsumo-2-25"
  ]) {
    assert.equal(ids.has(id), false, id);
  }
  for (const id of [
    "child-ron-1-30",
    "child-tsumo-2-20",
    "child-tsumo-3-25",
    "parent-ron-2-25",
    "parent-ron-2-110"
  ]) {
    assert.equal(ids.has(id), true, id);
  }
});

test("子のロンの基本計算と100点未満の切り上げ", () => {
  assert.equal(ron(1, 20), 700);
  assert.equal(ron(1, 30), 1000);
  assert.equal(ron(1, 40), 1300);
  assert.equal(ron(2, 25), 1600);
  assert.equal(ron(2, 30), 2000);
  assert.equal(ron(2, 40), 2600);
  assert.equal(ron(3, 30), 3900);
  assert.equal(ron(3, 60), 7700);
});

test("親のロンは子の1.5倍を100点未満切り上げ", () => {
  assert.equal(ron(1, 30, "parent"), 1500);
  assert.equal(ron(2, 30, "parent"), 2900);
  assert.equal(ron(3, 30, "parent"), 5800);
  assert.equal(ron(3, 60, "parent"), 11600);
  assert.equal(ron(4, 30, "parent"), 11600);
});

test("4翻40符と3翻70符は満貫、4翻30符は切り上げ満貫にしない", () => {
  assert.equal(ron(4, 30), 7700);
  assert.equal(ron(4, 40), 8000);
  assert.equal(ron(3, 60), 7700);
  assert.equal(ron(3, 70), 8000);
  assert.equal(ron(4, 30, "parent"), 11600);
  assert.equal(ron(4, 40, "parent"), 12000);
});

test("翻数による満貫以上の点数", () => {
  assert.equal(ron(5, 20), 8000);
  assert.equal(ron(6, 30), 12000);
  assert.equal(ron(7, 110), 12000);
  assert.equal(ron(8, 40), 16000);
  assert.equal(ron(10, 30), 16000);
  assert.equal(ron(11, 50), 24000);
  assert.equal(ron(12, 30), 24000);
  assert.equal(ron(13, 110), 32000);

  assert.equal(ron(5, 20, "parent"), 12000);
  assert.equal(ron(6, 30, "parent"), 18000);
  assert.equal(ron(8, 40, "parent"), 24000);
  assert.equal(ron(11, 50, "parent"), 36000);
  assert.equal(ron(13, 110, "parent"), 48000);
});

test("二倍以上の役満も翻数に応じて計算する", () => {
  assert.equal(ron(26, 50), 64000);
  assert.equal(ron(39, 50), 96000);
  assert.equal(ron(65, 60), 160000);
  assert.deepEqual(tsumo(26, 50), [16000, 32000]);
  assert.deepEqual(tsumo(26, 50, "parent"), [32000, 32000, 32000]);
  assert.equal(getBaseInfo(26, 50).limit, "二倍役満");
  assert.equal(getBaseInfo(65, 60).limit, "五倍役満");
});

test("本場はロンで300点、ツモで各支払い100点ずつ加算される", () => {
  assert.equal(calculateScore({ han: 1, fu: 30, player: "child", method: "ron", honba: 0 }).total, 1000);
  assert.equal(calculateScore({ han: 1, fu: 30, player: "child", method: "ron", honba: 1 }).total, 1300);
  assert.equal(calculateScore({ han: 1, fu: 30, player: "child", method: "ron", honba: 2 }).total, 1600);

  assert.equal(calculateScore({ han: 1, fu: 30, player: "parent", method: "ron", honba: 1 }).total, 1800);
  assert.equal(calculateScore({ han: 1, fu: 30, player: "parent", method: "ron", honba: 2 }).total, 2100);

  assert.deepEqual(
    calculateScore({ han: 1, fu: 30, player: "child", method: "tsumo", honba: 1 }).payments,
    [400, 600]
  );
  assert.deepEqual(
    calculateScore({ han: 1, fu: 30, player: "child", method: "tsumo", honba: 2 }).payments,
    [500, 700]
  );
  assert.deepEqual(
    calculateScore({ han: 1, fu: 30, player: "parent", method: "tsumo", honba: 1 }).payments,
    [600, 600, 600]
  );
  assert.deepEqual(
    calculateScore({ han: 1, fu: 30, player: "parent", method: "tsumo", honba: 2 }).payments,
    [700, 700, 700]
  );
});

test("本場の計算過程には加算点と合計が出る", () => {
  const ron = calculateScore({ han: 1, fu: 30, player: "child", method: "ron", honba: 2 });
  const ronSteps = getCalculationSteps({ han: 1, fu: 30, player: "child", method: "ron", honba: 2 }, ron);
  assert.ok(ronSteps.some((step) => step.includes("2本場")));
  assert.ok(ronSteps.some((step) => step.includes("600点")));
  assert.ok(ronSteps.some((step) => step.includes("1,600点")));

  const tsumo = calculateScore({ han: 1, fu: 30, player: "child", method: "tsumo", honba: 1 });
  const tsumoSteps = getCalculationSteps({ han: 1, fu: 30, player: "child", method: "tsumo", honba: 1 }, tsumo);
  assert.ok(tsumoSteps.some((step) => step.includes("各支払い")));
  assert.ok(tsumoSteps.some((step) => step.includes("400点 / 600点")));
});

test("子のツモは子と親の支払い、親のツモはオール", () => {
  assert.deepEqual(tsumo(1, 30), [300, 500]);
  assert.deepEqual(tsumo(2, 30), [500, 1000]);
  assert.deepEqual(tsumo(3, 30), [1000, 2000]);
  assert.deepEqual(tsumo(4, 40), [2000, 4000]);
  assert.deepEqual(tsumo(5, 30), [2000, 4000]);
  assert.deepEqual(tsumo(13, 30), [8000, 16000]);

  assert.deepEqual(tsumo(1, 30, "parent"), [500, 500, 500]);
  assert.deepEqual(tsumo(3, 30, "parent"), [2000, 2000, 2000]);
  assert.deepEqual(tsumo(5, 30, "parent"), [4000, 4000, 4000]);
  assert.deepEqual(tsumo(13, 30, "parent"), [16000, 16000, 16000]);
});

test("自由入力は桁区切り・全角数字・複数の区切りに対応", () => {
  const ronQuestion = { han: 3, fu: 40, player: "child", method: "ron" };
  for (const answer of ["5200", "5,200", "5，200", "５２００", "5200点", " 5,200点 "]) {
    assert.equal(parseAnswer(answer, ronQuestion).valid, true, answer);
  }
  assert.equal(parseAnswer("5300", ronQuestion).valid, false);
  assert.equal(parseAnswer("5200/5200", ronQuestion).valid, false);
  assert.equal(parseAnswer("5200オール", ronQuestion).valid, false);
  assert.equal(parseAnswer("五千二百", ronQuestion).valid, false);

  const childTsumo = { han: 3, fu: 30, player: "child", method: "tsumo" };
  for (const answer of ["1000/2000", "1,000/2,000", "1000-2000", "1000・2000", "1000 2000", "1000→2000"]) {
    assert.equal(parseAnswer(answer, childTsumo).valid, true, answer);
  }
  assert.equal(parseAnswer("2000/1000", childTsumo).valid, true);
  assert.equal(parseAnswer("2000/1000", childTsumo).reversed, true);
  assert.equal(parseAnswer("1000", childTsumo).valid, false);
  assert.match(parseAnswer("1000", childTsumo).message, /子の点数 \/ 親の点数/);
  assert.doesNotMatch(parseAnswer("1000", childTsumo).message, /2,000|3,900/);

  const parentTsumo = { han: 3, fu: 30, player: "parent", method: "tsumo" };
  for (const answer of ["2000", "2000オール", "2000 all", "2,000点オール", "2000/2000", "2000-2000-2000"]) {
    assert.equal(parseAnswer(answer, parentTsumo).valid, true, answer);
  }
});

test("すべての問題で点数と解説を生成できる", () => {
  for (const question of createQuestionBank()) {
    const result = calculateScore(question);
    const steps = getCalculationSteps(question, result);
    assert.ok(result.total > 0);
    assert.ok(result.display.length > 0);
    assert.ok(steps.length >= 2);
    assert.ok(FU_VALUES.includes(question.fu));
  }
});