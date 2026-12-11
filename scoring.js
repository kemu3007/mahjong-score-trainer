(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.MahjongScoring = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const FU_VALUES = Object.freeze([20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110]);
  const HAN_VALUES = Object.freeze(Array.from({ length: 13 }, (_, index) => index + 1));
  const PLAYERS = Object.freeze({
    child: "子",
    parent: "親"
  });
  const METHODS = Object.freeze({
    ron: "ロン",
    tsumo: "ツモ"
  });

  function formatNumber(value) {
    return new Intl.NumberFormat("ja-JP").format(value);
  }

  function roundToHundred(value) {
    return Math.ceil(value / 100) * 100;
  }

  function validateCondition(han, fu, player, method, honba) {
    if (!Number.isInteger(han) || han < 1 || han > 104) {
      throw new RangeError("翻は1〜104の整数で指定してください。");
    }
    if (!FU_VALUES.includes(fu) && !(fu === 0 && han >= 13)) {
      throw new RangeError("符は20、25、30、40、50、60、70、80、90、100、110のいずれかです。役満では0符も使えます。");
    }
    if (!Object.hasOwn(PLAYERS, player)) {
      throw new RangeError("親か子かを指定してください。");
    }
    if (!Object.hasOwn(METHODS, method)) {
      throw new RangeError("ロンかツモかを指定してください。");
    }
    if (!Number.isInteger(honba) || honba < 0) {
      throw new RangeError("本場は0以上の整数で指定してください。");
    }
  }

  function getBaseInfo(han, fu) {
    if (han >= 13) {
      const yakumanCount = han >= 26 ? Math.floor(han / 13) : 1;
      const names = ["", "役満", "二倍役満", "三倍役満", "四倍役満", "五倍役満", "六倍役満", "七倍役満", "八倍役満"];
      return {
        base: 8000 * yakumanCount,
        limit: names[yakumanCount] || `${yakumanCount}倍役満`
      };
    }
    if (han >= 11) {
      return { base: 6000, limit: "三倍満" };
    }
    if (han >= 8) {
      return { base: 4000, limit: "倍満" };
    }
    if (han >= 6) {
      return { base: 3000, limit: "跳満" };
    }
    if (han >= 5) {
      return { base: 2000, limit: "満貫" };
    }

    const base = fu * 2 ** (han + 2);
    if (base >= 2000) {
      return { base: 2000, limit: "満貫" };
    }
    return { base, limit: null };
  }

  function calculateScore(question) {
    const { han, fu, player, method, honba = 0 } = question;
    validateCondition(han, fu, player, method, honba);

    const { base, limit } = getBaseInfo(han, fu);
    const common = { han, fu, player, method, honba, base, limit };

    if (method === "ron") {
      const total = roundToHundred(base * (player === "parent" ? 6 : 4)) + 300 * honba;
      return {
        ...common,
        kind: "ron",
        total,
        payments: [total],
        display: `${formatNumber(total)}点`,
        compact: formatNumber(total)
      };
    }

    if (player === "parent") {
      const all = roundToHundred(base * 2) + 100 * honba;
      return {
        ...common,
        kind: "parentTsumo",
        total: all * 3,
        payments: [all, all, all],
        display: `${formatNumber(all)}点オール`,
        compact: `${formatNumber(all)}オール`
      };
    }

    const fromChild = roundToHundred(base) + 100 * honba;
    const fromParent = roundToHundred(base * 2) + 100 * honba;
    return {
      ...common,
      kind: "childTsumo",
      total: fromChild * 2 + fromParent,
      payments: [fromChild, fromParent],
      display: `${formatNumber(fromChild)}点 / ${formatNumber(fromParent)}点`,
      compact: `${formatNumber(fromChild)}/${formatNumber(fromParent)}`
    };
  }

  function isValidQuestion(question) {
    const { han, fu, method } = question;
    if (fu === 20) return method === "tsumo" && han >= 2;
    if (fu === 25) return han >= 2 && (method === "ron" || han >= 3);
    if (fu === 110) return han >= 2;
    return true;
  }

  function createQuestionBank() {
    const questions = [];
    let number = 1;

    for (const player of ["child", "parent"]) {
      for (const method of ["ron", "tsumo"]) {
        for (const han of HAN_VALUES) {
          for (const fu of FU_VALUES) {
            const question = {
              id: `${player}-${method}-${han}-${fu}`,
              number,
              han,
              fu,
              player,
              method
            };
            if (!isValidQuestion(question)) continue;
            questions.push(question);
            number += 1;
          }
        }
      }
    }

    return questions;
  }

  function getCalculationSteps(question, result = calculateScore(question)) {
    const { han, fu, player, method, base, limit, honba = 0 } = result;
    const steps = [];

    if (limit) {
      steps.push(`${limit}なので、基本点は${formatNumber(base)}点です。`);
      if (method === "ron") {
        const basePayment = result.total - 300 * honba;
        steps.push(`${PLAYERS[player]}のロン：${formatNumber(basePayment)}点`);
      } else if (player === "parent") {
        const basePayment = result.payments[0] - 100 * honba;
        steps.push(`親のツモ：${formatNumber(basePayment)}点オール`);
      } else {
        const [fromChild, fromParent] = result.payments.map(
          (payment) => payment - 100 * honba
        );
        steps.push(`子の支払い：${formatNumber(fromChild)}点`);
        steps.push(`親の支払い：${formatNumber(fromParent)}点`);
      }
    } else {
      steps.push(`基本点：${fu}符 × 2^(${han}翻 + 2) = ${formatNumber(base)}点`);

      if (method === "ron") {
        const multiplier = player === "parent" ? 6 : 4;
        const raw = base * multiplier;
        const basePayment = result.total - 300 * honba;
        steps.push(
          `${PLAYERS[player]}のロン：${formatNumber(base)} × ${multiplier} = ${formatNumber(raw)}`
        );
        steps.push(`100点未満を切り上げて、${formatNumber(basePayment)}点です。`);
      } else if (player === "parent") {
        const raw = base * 2;
        const basePayment = result.payments[0] - 100 * honba;
        steps.push(`親のツモ：${formatNumber(base)} × 2 = ${formatNumber(raw)}`);
        steps.push(`100点未満を切り上げて、${formatNumber(basePayment)}点オールです。`);
      } else {
        const [fromChild, fromParent] = result.payments.map(
          (payment) => payment - 100 * honba
        );
        steps.push(`子の支払い：${formatNumber(base)} → ${formatNumber(fromChild)}点`);
        steps.push(
          `親の支払い：${formatNumber(base)} × 2 = ${formatNumber(base * 2)} → ${formatNumber(fromParent)}点`
        );
      }
    }

    if (honba > 0) {
      if (method === "ron") {
        steps.push(`${honba}本場：${formatNumber(300 * honba)}点を加算します。`);
        steps.push(`合計：${formatNumber(result.total)}点`);
      } else if (player === "parent") {
        steps.push(`${honba}本場：各支払いに${formatNumber(100 * honba)}点を加算します。`);
        steps.push(`合計：${formatNumber(result.payments[0])}点オール`);
      } else {
        steps.push(`${honba}本場：各支払いに${formatNumber(100 * honba)}点を加算します。`);
        steps.push(
          `合計：${formatNumber(result.payments[0])}点 / ${formatNumber(result.payments[1])}点`
        );
      }
    }

    return steps;
  }

  function normalizeAnswerText(value) {
    return String(value)
      .trim()
      .replace(/[０-９]/g, (digit) => String.fromCharCode(digit.charCodeAt(0) - 0xfee0))
      .replace(/(?:オール|おーる|all)/gi, " ALLMARK ")
      .replace(/[／]/g, "/")
      .replace(/[－ー−–—]/g, "-")
      .replace(/[，]/g, ",")
      .replace(/[・、]/g, "/")
      .replace(/[　]/g, " ")
      .replace(/点/g, "")
      .trim();
  }

  function splitAnswerNumbers(value) {
    const normalized = normalizeAnswerText(value);
    const hasAll = normalized.includes("ALLMARK");
    const withoutAll = normalized.replace(/ALLMARK/g, " ").trim();

    if (!withoutAll) {
      return { numbers: [], hasAll };
    }

    // 5,200 のような桁区切りだけを先に処理する。
    const withThousandsRemoved = withoutAll.replace(
      /(^|[^\d,])(\d{1,3}(?:,\d{3})+)(?!\d)/g,
      (_, prefix, number) => prefix + number.replace(/,/g, "")
    );

    if (!/^[\d\s,./:→-]+$/u.test(withThousandsRemoved)) {
      return { numbers: null, hasAll };
    }

    const tokens = withThousandsRemoved
      .split(/[\s,./:→-]+/u)
      .filter(Boolean);

    if (tokens.some((token) => !/^\d+$/u.test(token))) {
      return { numbers: null, hasAll };
    }

    return {
      numbers: tokens.map((token) => Number.parseInt(token, 10)),
      hasAll
    };
  }

  function parseAnswer(input, question) {
    const result = calculateScore(question);
    const { numbers, hasAll } = splitAnswerNumbers(input);

    if (numbers === null) {
      return {
        valid: false,
        reason: "format",
        message: "数字と区切り記号で入力してください。例：5200、5,200、1000/2000"
      };
    }

    if (numbers.length === 0) {
      return { valid: false, reason: "empty", message: "点数を入力してください。" };
    }

    if (result.kind === "ron") {
      if (hasAll) {
        return {
          valid: false,
          reason: "format",
          message: "ロンは「5200」のように、1つの点数で入力してください。"
        };
      }
      if (numbers.length !== 1) {
        return {
          valid: false,
          reason: "count",
          message: "ロンは「5200」のように、1つの点数で入力してください。"
        };
      }
      return {
        valid: numbers[0] === result.total,
        hasAll,
        actual: numbers[0]
      };
    }

    if (result.kind === "parentTsumo") {
      const all = result.payments[0];
      if (![1, 2, 3].includes(numbers.length)) {
        return {
          valid: false,
          reason: "count",
          message: "親のツモは「2000オール」または「2000」のように入力してください。"
        };
      }
      const valid =
        (numbers.length === 1 && numbers[0] === all) ||
        (numbers.length === 2 && numbers.every((number) => number === all)) ||
        (numbers.length === 3 && numbers.every((number) => number === all));

      return { valid, hasAll, actual: numbers };
    }

    const [fromChild, fromParent] = result.payments;
    if (numbers.length !== 2 || hasAll) {
      return {
        valid: false,
        reason: "count",
        message: "子のツモは「子の点数 / 親の点数」で入力してください。例：1000/2000"
      };
    }

    const normalOrder = numbers[0] === fromChild && numbers[1] === fromParent;
    const reverseOrder = numbers[0] === fromParent && numbers[1] === fromChild;

    return {
      valid: normalOrder || reverseOrder,
      hasAll,
      reversed: !normalOrder && reverseOrder,
      actual: numbers
    };
  }

  function getQuestionLabel(question) {
    return `${PLAYERS[question.player]}・${METHODS[question.method]}・${question.han}翻・${question.fu}符`;
  }

  return Object.freeze({
    FU_VALUES,
    HAN_VALUES,
    PLAYERS,
    METHODS,
    calculateScore,
    createQuestionBank,
    formatNumber,
    getBaseInfo,
    getCalculationSteps,
    getQuestionLabel,
    isValidQuestion,
    parseAnswer,
    roundToHundred,
    splitAnswerNumbers
  });
});