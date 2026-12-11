(() => {
  "use strict";

  const scoring = window.MahjongScoring;
  const yakuGuide = window.MahjongYakuGuide || [];
  const yakuNameMap = new Map(yakuGuide.map((entry) => [entry.key, entry.name]));
  const handBank = (window.MahjongHands || []).map((hand, index) => ({
    ...hand,
    number: index + 1,
    questionType: "hand",
    player: hand.seatWind === 27 ? "parent" : "child",
    method: hand.isTsumo ? "tsumo" : "ron",
    yakuNames: hand.yaku.map((item) => item.name)
  }));
  const hanfuBank = scoring.createQuestionBank().map((question) => ({
    ...question,
    questionType: "hanfu"
  }));

  const STORAGE_KEY = "mahjong-score-trainer-v1";
  const BANK_PAGE_SIZE = 36;
  const WINDS = { 27: "東", 28: "南", 29: "西", 30: "北" };
  const FU_REASONS = {
    base: "副底",
    closed_pon: "暗刻（中張牌）",
    closed_terminal_pon: "暗刻（么九牌）",
    open_pon: "明刻（中張牌）",
    open_terminal_pon: "明刻（么九牌）",
    closed_kan: "暗槓",
    open_kan: "明槓",
    tsumo: "ツモ",
    pair_wait: "単騎待ち",
    kanchan: "嵌張待ち",
    penchan: "辺張待ち",
    valued_pair: "役牌の雀頭",
    double_valued_pair: "連風牌の雀頭",
    hand_without_fu: "符なし"
  };

  const state = {
    mode: handBank.length ? "hand" : "hanfu",
    current: handBank[0] || hanfuBank[0],
    answered: false,
    revealed: false,
    tableKey: "child-ron",
    bankPage: 0,
    stats: loadStats()
  };

  const elements = {
    answerForm: document.getElementById("answer-form"),
    answerInput: document.getElementById("answer-input"),
    answerHelp: document.getElementById("answer-help"),
    answerActions: document.getElementById("answer-actions"),
    checkAnswer: document.getElementById("check-answer"),
    showAnswer: document.getElementById("show-answer"),
    retryQuestion: document.getElementById("retry-question"),
    nextQuestion: document.getElementById("next-question"),
    inputError: document.getElementById("input-error"),
    feedback: document.getElementById("feedback"),
    feedbackIcon: document.getElementById("feedback-icon"),
    feedbackTitle: document.getElementById("feedback-title"),
    feedbackAnswer: document.getElementById("feedback-answer"),
    calculation: document.getElementById("calculation"),
    orderNote: document.getElementById("order-note"),
    yakuSummary: document.getElementById("yaku-summary"),
    questionNumber: document.getElementById("question-number"),
    questionTotal: document.getElementById("question-total"),
    questionHan: document.getElementById("question-han"),
    questionFu: document.getElementById("question-fu"),
    conditionPlayer: document.getElementById("condition-player"),
    conditionMethod: document.getElementById("condition-method"),
    handQuestion: document.getElementById("hand-question"),
    hanfuQuestion: document.getElementById("hanfu-question"),
    handContext: document.getElementById("hand-context"),
    handMelds: document.getElementById("hand-melds"),
    handTiles: document.getElementById("hand-tiles"),
    doraArea: document.getElementById("dora-area"),
    yakuStudy: document.getElementById("yaku-study"),
    yakuList: document.getElementById("yaku-list"),
    yakuSearch: document.getElementById("yaku-search"),
    yakuCategory: document.getElementById("yaku-category"),
    filterRange: document.getElementById("filter-range"),
    filterPlayer: document.getElementById("filter-player"),
    filterMethod: document.getElementById("filter-method"),
    filterWeak: document.getElementById("filter-weak"),
    filterYaku: document.getElementById("filter-yaku"),
    yakuFilterWrap: document.getElementById("yaku-filter-wrap"),
    filters: document.querySelector(".filters"),
    statAttempts: document.getElementById("stat-attempts"),
    statAccuracy: document.getElementById("stat-accuracy"),
    statStreak: document.getElementById("stat-streak"),
    statBest: document.getElementById("stat-best"),
    resetStats: document.getElementById("reset-stats"),
    toggleHint: document.getElementById("toggle-hint"),
    hintContent: document.getElementById("hint-content"),
    tableHead: document.getElementById("score-table-head"),
    tableBody: document.getElementById("score-table-body"),
    tableDescription: document.getElementById("table-description"),
    tableCaption: document.getElementById("score-table-caption"),
    tableNote: document.getElementById("table-note"),
    bankDialog: document.getElementById("bank-dialog"),
    bankTitle: document.getElementById("bank-title"),
    openBank: document.getElementById("open-bank"),
    closeBank: document.getElementById("close-bank"),
    bankSummary: document.getElementById("bank-summary"),
    bankList: document.getElementById("bank-list"),
    bankPrev: document.getElementById("bank-prev"),
    bankNext: document.getElementById("bank-next"),
    bankPage: document.getElementById("bank-page"),
    toast: document.getElementById("toast"),
    modeTabs: document.querySelectorAll(".mode-tab")
  };

  let toastTimer;

  function loadStats() {
    const fallback = { attempts: 0, correct: 0, streak: 0, best: 0, mistakes: {} };
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!saved || typeof saved !== "object") return fallback;
      return {
        attempts: Number.isFinite(saved.attempts) ? saved.attempts : 0,
        correct: Number.isFinite(saved.correct) ? saved.correct : 0,
        streak: Number.isFinite(saved.streak) ? saved.streak : 0,
        best: Number.isFinite(saved.best) ? saved.best : 0,
        mistakes: saved.mistakes && typeof saved.mistakes === "object" ? saved.mistakes : {}
      };
    } catch {
      return fallback;
    }
  }

  function saveStats() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.stats));
    } catch {
      // ローカル保存が使えない環境でも練習は続けられるようにする。
    }
  }

  function renderStats() {
    const { attempts, correct, streak, best } = state.stats;
    elements.statAttempts.textContent = scoring.formatNumber(attempts);
    elements.statAccuracy.textContent = attempts
      ? `${Math.round((correct / attempts) * 100)}%`
      : "—";
    elements.statStreak.textContent = scoring.formatNumber(streak);
    elements.statBest.textContent = scoring.formatNumber(best);
  }

  function activeBank() {
    return state.mode === "hand" ? handBank : hanfuBank;
  }

  function randomChoice(items) {
    return items[Math.floor(Math.random() * items.length)];
  }

  function yakuName(key) {
    return yakuNameMap.get(key) || key;
  }

  function formatHanLabel(han) {
    if (han >= 13) {
      return `${han}翻（${scoring.getBaseInfo(han, 30).limit}）`;
    }
    return `${han}翻`;
  }

  function formatGuideHan(entry) {
    if (entry.category === "役満") {
      if (entry.hanClosed >= 26) return "二倍役満";
      return entry.hanOpen === 0 ? "役満（門前のみ）" : "役満";
    }
    if (entry.hanOpen === 0) return `${entry.hanClosed}翻（門前のみ）`;
    if (entry.hanClosed === entry.hanOpen) return `${entry.hanClosed}翻`;
    return `${entry.hanClosed}翻 / 鳴き${entry.hanOpen}翻`;
  }

  function getFilteredQuestions() {
    return activeBank().filter((question) => {
      if (elements.filterRange.value === "normal" && question.han > 4) return false;
      if (elements.filterRange.value === "limit" && question.han < 5) return false;
      if (elements.filterPlayer.value !== "all" && question.player !== elements.filterPlayer.value) {
        return false;
      }
      if (elements.filterMethod.value !== "all" && question.method !== elements.filterMethod.value) {
        return false;
      }
      if (
        state.mode === "hand" &&
        elements.filterYaku.value !== "all" &&
        !question.yakuNames.includes(elements.filterYaku.value)
      ) {
        return false;
      }
      if (elements.filterWeak.checked && !state.stats.mistakes[question.id]) return false;
      return true;
    });
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    elements.toast.textContent = message;
    elements.toast.classList.add("visible");
    toastTimer = setTimeout(() => elements.toast.classList.remove("visible"), 3600);
  }

  function pickNextQuestion() {
    if (state.mode === "yaku") return;
    let candidates = getFilteredQuestions();

    if (candidates.length === 0 && elements.filterYaku.value !== "all") {
      elements.filterYaku.value = "all";
      candidates = getFilteredQuestions();
      showToast("その役と出題条件が重なる牌姿がないため、役の絞り込みを解除しました。");
    }

    if (candidates.length === 0 && elements.filterWeak.checked) {
      elements.filterWeak.checked = false;
      candidates = getFilteredQuestions();
      showToast("条件に合う苦手問題はまだありません。すべての問題から出題します。");
    }

    if (candidates.length === 0) {
      showToast("出題できる問題がありません。");
      return;
    }

    let next = randomChoice(candidates);
    if (candidates.length > 1) {
      while (next.id === state.current.id) {
        next = randomChoice(candidates);
      }
    }

    state.current = next;
    state.bankPage = 0;
    renderQuestion(true);
  }

  function getInputHelp(question) {
    if (question.method === "ron") {
      return "ロンは「5200」または「5,200」の形式で入力してください。";
    }
    if (question.player === "parent") {
      return "親のツモは「2000オール」または「2000」で入力できます。";
    }
    return "子のツモは「子 / 親」の順。例：1000/2000、1000・2000";
  }

  function getInputPlaceholder(question) {
    if (question.method === "ron") return "例：5200";
    if (question.player === "parent") return "例：2000オール";
    return "例：1000/2000";
  }

  function makeTile(tile, { small = false, winning = false } = {}) {
    const element = document.createElement("span");
    element.className = "tile";
    if (small) element.classList.add("tile-small");
    if (winning) element.classList.add("tile-winning");

    let rank;
    let suit;
    let suitClass;
    let label;
    if (tile < 9) {
      rank = ["一", "二", "三", "四", "五", "六", "七", "八", "九"][tile];
      suit = "萬";
      suitClass = "tile-man";
      label = `${tile + 1}萬`;
    } else if (tile < 18) {
      rank = String(tile - 8);
      suit = "筒";
      suitClass = "tile-pin";
      label = `${tile - 8}筒`;
    } else if (tile < 27) {
      rank = String(tile - 17);
      suit = "索";
      suitClass = "tile-sou";
      label = `${tile - 17}索`;
    } else {
      const honors = ["東", "南", "西", "北", "白", "發", "中"];
      rank = honors[tile - 27];
      suit = "字";
      suitClass = "tile-honor";
      label = rank;
    }
    element.classList.add(suitClass);
    element.setAttribute("role", "img");
    element.setAttribute("aria-label", label);

    const rankElement = document.createElement("span");
    rankElement.className = "tile-rank";
    rankElement.textContent = rank;
    const suitElement = document.createElement("span");
    suitElement.className = "tile-suit";
    suitElement.textContent = suit;
    element.append(rankElement, suitElement);
    return element;
  }

  function makeTileRow(tiles, { small = false, winningIndex = -1 } = {}) {
    const row = document.createElement("div");
    row.className = "tile-row";
    tiles.forEach((tile, index) => {
      row.append(makeTile(tile, {
        small,
        winning: index === winningIndex
      }));
    });
    return row;
  }

  function makeContextBadge(text, className = "") {
    const badge = document.createElement("span");
    badge.className = `context-badge ${className}`.trim();
    badge.textContent = text;
    return badge;
  }

  function renderHandQuestion(question) {
    const context = [
      makeContextBadge(`${WINDS[question.roundWind]}場`),
      makeContextBadge(`${WINDS[question.seatWind]}家`),
      makeContextBadge(question.method === "tsumo" ? "ツモ" : "ロン", "win"),
      makeContextBadge(question.isOpen ? "鳴き" : "門前")
    ];
    if (question.isRiichi) context.push(makeContextBadge("リーチ", "special"));
    if (question.isIppatsu) context.push(makeContextBadge("一発", "special"));
    if (question.isHaitei) context.push(makeContextBadge("海底", "special"));
    if (question.isHoutei) context.push(makeContextBadge("河底", "special"));
    elements.handContext.replaceChildren(...context);

    const melds = question.melds.map((meld) => {
      const group = document.createElement("div");
      group.className = "hand-meld";
      const label = document.createElement("span");
      label.className = "meld-label";
      label.textContent = meld.type === "sequence" ? "チー" : "ポン";
      group.append(label, makeTileRow(meld.tiles, { small: true }));
      return group;
    });
    elements.handMelds.replaceChildren(...melds);
    elements.handMelds.hidden = melds.length === 0;

    elements.handTiles.replaceChildren(
      makeTileRow(question.concealed, { winningIndex: question.winIndex })
    );
    elements.handTiles.setAttribute(
      "aria-label",
      `手牌 ${question.concealed.map((tile) => {
        const row = makeTile(tile);
        return row.getAttribute("aria-label");
      }).join("、")}。和了牌は最後`
    );

    const doraGroups = [];
    if (question.doraIndicators.length) {
      const group = document.createElement("div");
      group.className = "dora-group";
      const label = document.createElement("span");
      label.textContent = "ドラ表示牌";
      group.append(label, makeTileRow(question.doraIndicators, { small: true }));
      doraGroups.push(group);
    }
    if (question.uraDoraIndicators.length) {
      const group = document.createElement("div");
      group.className = "dora-group";
      const label = document.createElement("span");
      label.textContent = "裏ドラ表示牌";
      group.append(label, makeTileRow(question.uraDoraIndicators, { small: true }));
      doraGroups.push(group);
    }
    if (!doraGroups.length) {
      const label = document.createElement("span");
      label.textContent = "ドラ表示牌なし";
      doraGroups.push(label);
    }
    elements.doraArea.replaceChildren(...doraGroups);
  }

  function renderQuestion(moveFocus) {
    const question = state.current;
    if (!question) return;

    state.answered = false;
    state.revealed = false;
    updateModeTabs();

    elements.yakuStudy.hidden = true;
    elements.answerForm.hidden = false;
    elements.answerActions.hidden = false;
    elements.handQuestion.hidden = state.mode !== "hand";
    elements.hanfuQuestion.hidden = state.mode !== "hanfu";
    elements.yakuFilterWrap.hidden = state.mode !== "hand";

    if (state.mode === "hand") {
      elements.questionNumber.textContent = `牌姿 ${String(question.number).padStart(4, "0")}`;
      elements.questionTotal.textContent = `全${handBank.length}問`;
      renderHandQuestion(question);
    } else {
      elements.questionNumber.textContent = `Q.${String(question.number).padStart(3, "0")}`;
      elements.questionTotal.textContent = `全${hanfuBank.length}問`;
      elements.questionHan.textContent = `${question.han}翻`;
      elements.questionFu.textContent = `${question.fu}符`;
      elements.conditionPlayer.textContent = scoring.PLAYERS[question.player];
      elements.conditionMethod.textContent = scoring.METHODS[question.method];
      elements.conditionPlayer.className = `badge badge-player ${question.player}`;
      elements.conditionMethod.className = `badge badge-method ${question.method}`;
    }

    elements.answerInput.value = "";
    elements.answerInput.disabled = false;
    elements.answerInput.removeAttribute("aria-invalid");
    elements.answerInput.placeholder = getInputPlaceholder(question);
    elements.answerHelp.textContent = getInputHelp(question);
    elements.inputError.hidden = true;
    elements.inputError.textContent = "";
    elements.checkAnswer.disabled = false;
    elements.checkAnswer.textContent = "判定する";
    elements.showAnswer.hidden = false;
    elements.retryQuestion.hidden = true;
    elements.nextQuestion.hidden = false;
    elements.feedback.hidden = true;
    elements.feedback.className = "feedback";
    elements.yakuSummary.hidden = true;
    elements.orderNote.hidden = true;
    elements.calculation.replaceChildren();

    setScoreTable(`${question.player}-${question.method}`);

    if (moveFocus) {
      elements.answerInput.focus({ preventScroll: true });
    }
  }

  function showInputError(message) {
    elements.inputError.textContent = message;
    elements.inputError.hidden = false;
    elements.answerInput.setAttribute("aria-invalid", "true");
    elements.answerInput.focus();
    elements.answerInput.select();
  }

  function renderYakuSummary(question) {
    if (state.mode !== "hand") {
      elements.yakuSummary.hidden = true;
      return;
    }
    elements.yakuSummary.hidden = false;
    const total = document.createElement("p");
    total.className = "yaku-total";
    total.textContent = question.fu > 0
      ? `${formatHanLabel(question.han)} ${question.fu}符`
      : formatHanLabel(question.han);
    const chips = document.createElement("div");
    chips.className = "yaku-chips";
    question.yaku.forEach((item) => {
      const chip = document.createElement("span");
      chip.className = "yaku-chip";
      chip.textContent = `${yakuName(item.name)} ${formatHanLabel(item.han)}`;
      chips.append(chip);
    });
    elements.yakuSummary.replaceChildren(total, chips);
  }

  function renderFeedback(kind, question, result, reversed = false) {
    elements.feedback.hidden = false;
    elements.feedback.className = `feedback feedback-${kind}`;
    elements.feedbackIcon.textContent = kind === "correct" ? "✓" : kind === "wrong" ? "×" : "?";
    elements.feedbackTitle.textContent =
      kind === "correct" ? "正解です！" : kind === "wrong" ? "惜しい！" : "答えを確認";
    elements.feedbackAnswer.textContent = `正解：${result.display}`;
    elements.orderNote.hidden = !reversed;
    renderYakuSummary(question);

    const steps = [];
    if (state.mode === "hand" && question.fuDetails.length) {
      const details = question.fuDetails
        .map((detail) => `${FU_REASONS[detail.reason] || detail.reason} ${detail.fu}符`)
        .join(" + ");
      steps.push(`符の内訳：${details} = ${question.fu}符`);
    }
    steps.push(...scoring.getCalculationSteps(question, result));

    const items = steps.map((step) => {
      const item = document.createElement("li");
      item.textContent = step;
      return item;
    });
    elements.calculation.replaceChildren(...items);
    elements.answerInput.disabled = true;
    elements.checkAnswer.textContent = "次の問題";
    elements.showAnswer.hidden = true;
    elements.nextQuestion.hidden = true;
    elements.retryQuestion.hidden = !(kind === "wrong" || kind === "revealed");
  }

  function checkAnswer(event) {
    event.preventDefault();
    if (state.mode === "yaku") return;
    if (state.answered) {
      pickNextQuestion();
      return;
    }

    const question = state.current;
    const parsed = scoring.parseAnswer(elements.answerInput.value, question);

    elements.inputError.hidden = true;
    elements.answerInput.removeAttribute("aria-invalid");

    if (parsed.reason) {
      showInputError(parsed.message);
      return;
    }

    const result = scoring.calculateScore(question);
    state.answered = true;
    state.stats.attempts += 1;

    if (parsed.valid) {
      state.stats.correct += 1;
      state.stats.streak += 1;
      state.stats.best = Math.max(state.stats.best, state.stats.streak);
      delete state.stats.mistakes[question.id];
      renderFeedback("correct", question, result, parsed.reversed);
    } else {
      state.stats.streak = 0;
      state.stats.mistakes[question.id] = (state.stats.mistakes[question.id] || 0) + 1;
      renderFeedback("wrong", question, result);
    }

    saveStats();
    renderStats();
  }

  function revealAnswer() {
    if (state.answered || state.mode === "yaku") return;
    state.answered = true;
    state.revealed = true;
    state.stats.attempts += 1;
    state.stats.streak = 0;
    state.stats.mistakes[state.current.id] =
      (state.stats.mistakes[state.current.id] || 0) + 1;
    elements.inputError.hidden = true;
    elements.answerInput.removeAttribute("aria-invalid");
    saveStats();
    renderStats();
    renderFeedback(
      "revealed",
      state.current,
      scoring.calculateScore(state.current)
    );
  }

  function setScoreTable(key) {
    state.tableKey = key;
    document.querySelectorAll(".table-tab").forEach((tab) => {
      tab.setAttribute("aria-selected", String(tab.dataset.table === key));
      tab.tabIndex = tab.dataset.table === key ? 0 : -1;
    });
    renderScoreTable();
  }

  function renderScoreTable() {
    const [player, method] = state.tableKey.split("-");
    const current = state.current;
    const isCurrentTable = current && state.tableKey === `${current.player}-${current.method}`;

    const descriptions = {
      "child-ron": "子のロンあがり。単位は点です。",
      "parent-ron": "親のロンあがり。単位は点です。",
      "child-tsumo": "子のツモあがり。「子 / 親」の支払いです。",
      "parent-tsumo": "親のツモあがり。3人全員が同じ点を支払います。"
    };
    elements.tableDescription.textContent = descriptions[state.tableKey];
    elements.tableCaption.textContent =
      `${scoring.PLAYERS[player]}・${scoring.METHODS[method]}の翻・符別点数表`;
    elements.tableNote.textContent = method === "tsumo"
      ? player === "child"
        ? "表は左右にスクロールできます。子のツモは「子 / 親」の順です。"
        : "表は左右にスクロールできます。「オール」は全員がその点を支払う表記です。"
      : "表は左右にスクロールできます。同じ条件の表では、該当する翻・符を色で表示します。";

    const headerRow = document.createElement("tr");
    const corner = document.createElement("th");
    corner.scope = "col";
    corner.textContent = "翻 \\ 符";
    headerRow.append(corner);

    for (const fu of scoring.FU_VALUES) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = `${fu}符`;
      if (isCurrentTable && current.fu === fu) th.className = "current-column";
      headerRow.append(th);
    }
    elements.tableHead.replaceChildren(headerRow);

    const rows = scoring.HAN_VALUES.map((han) => {
      const row = document.createElement("tr");
      if (isCurrentTable && current.han === han) row.className = "current-row";

      const th = document.createElement("th");
      th.scope = "row";
      th.textContent = `${han}翻`;
      row.append(th);

      for (const fu of scoring.FU_VALUES) {
        const cell = document.createElement("td");
        const valid = scoring.isValidQuestion({ han, fu, player, method });
        const result = scoring.calculateScore({ han, fu, player, method });
        cell.textContent = valid ? result.compact : "—";
        if (!valid) {
          cell.className = "invalid-cell";
          cell.setAttribute("aria-label", "実戦では成立しない組み合わせ");
        } else if (isCurrentTable && current.han === han && current.fu === fu) {
          cell.className = "current-cell";
          cell.setAttribute("aria-current", "true");
        }
        row.append(cell);
      }
      return row;
    });

    elements.tableBody.replaceChildren(...rows);

    requestAnimationFrame(() => {
      const activeCell = elements.tableBody.querySelector(".current-cell");
      const scroller = document.querySelector(".table-scroll");
      if (!activeCell || !scroller) return;
      const cellRect = activeCell.getBoundingClientRect();
      const scrollerRect = scroller.getBoundingClientRect();
      const left = cellRect.left - scrollerRect.left + scroller.scrollLeft;
      const right = left + cellRect.width;
      if (left < scroller.scrollLeft + 60) {
        scroller.scrollLeft = Math.max(0, left - 60);
      } else if (right > scroller.scrollLeft + scroller.clientWidth) {
        scroller.scrollLeft = right - scroller.clientWidth + 12;
      }
    });
  }

  function renderBank() {
    const filtered = getFilteredQuestions();
    const totalPages = Math.max(1, Math.ceil(filtered.length / BANK_PAGE_SIZE));
    state.bankPage = Math.min(Math.max(0, state.bankPage), totalPages - 1);
    const start = state.bankPage * BANK_PAGE_SIZE;
    const pageQuestions = filtered.slice(start, start + BANK_PAGE_SIZE);

    elements.bankTitle.textContent = state.mode === "hand" ? "牌姿一覧" : "問題一覧";
    elements.bankSummary.textContent = filtered.length
      ? `${start + 1}–${Math.min(start + BANK_PAGE_SIZE, filtered.length)} / ${filtered.length}問`
      : "0問";
    elements.bankPrev.disabled = state.bankPage === 0;
    elements.bankNext.disabled = state.bankPage >= totalPages - 1;
    const pageOptions = Array.from({ length: totalPages }, (_, index) => {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = `${index + 1}ページ`;
      return option;
    });
    elements.bankPage.replaceChildren(...pageOptions);
    elements.bankPage.value = String(state.bankPage);

    if (pageQuestions.length === 0) {
      const empty = document.createElement("p");
      empty.className = "bank-empty";
      empty.textContent = "条件に合う問題がありません。絞り込み条件を変更してください。";
      elements.bankList.replaceChildren(empty);
      return;
    }

    const buttons = pageQuestions.map((question) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "bank-question";
      button.dataset.questionId = question.id;

      const number = document.createElement("small");
      const label = document.createElement("strong");
      if (state.mode === "hand") {
        number.textContent = `牌姿 ${String(question.number).padStart(4, "0")}`;
        label.textContent = `${scoring.PLAYERS[question.player]}・${scoring.METHODS[question.method]} ${formatHanLabel(question.han)} ${question.fu}符`;
        const yaku = document.createElement("span");
        yaku.className = "bank-yaku";
        yaku.textContent = question.yaku.map((item) => yakuName(item.name)).join("・");
        button.append(number, label, yaku);
      } else {
        number.textContent = `Q.${String(question.number).padStart(3, "0")}`;
        label.textContent = scoring.getQuestionLabel(question);
        button.append(number, label);
      }
      return button;
    });

    elements.bankList.replaceChildren(...buttons);
  }

  function renderYakuList() {
    const query = elements.yakuSearch.value.trim().toLowerCase();
    const category = elements.yakuCategory.value;
    const entries = yakuGuide.filter((entry) => {
      if (category !== "all" && entry.category !== category) return false;
      if (!query) return true;
      return [entry.name, entry.reading, entry.key]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query));
    });

    const cards = entries.map((entry) => {
      const card = document.createElement("article");
      card.className = "yaku-card";

      const header = document.createElement("div");
      header.className = "yaku-card-header";
      const title = document.createElement("h3");
      title.textContent = entry.name;
      const han = document.createElement("span");
      han.className = "yaku-han";
      han.textContent = formatGuideHan(entry);
      header.append(title, han);

      const reading = document.createElement("p");
      reading.className = "yaku-reading";
      reading.textContent = entry.reading || "";
      const condition = document.createElement("p");
      condition.className = "yaku-condition";
      condition.textContent = entry.condition;
      card.append(header, reading, condition);

      const example = handBank.find((question) =>
        question.yakuNames.includes(entry.key)
      );
      if (example) {
        const exampleBox = document.createElement("div");
        exampleBox.className = "yaku-example";
        const tiles = [
          ...example.concealed,
          ...example.melds.flatMap((meld) => meld.tiles)
        ];
        exampleBox.append(makeTileRow(tiles, { small: true }));
        const practice = document.createElement("button");
        practice.type = "button";
        practice.className = "text-button";
        practice.dataset.yakuKey = entry.key;
        practice.textContent = "この役の牌姿を練習";
        exampleBox.append(practice);
        card.append(exampleBox);
      } else {
        const empty = document.createElement("p");
        empty.className = "yaku-example-empty";
        empty.textContent = "牌姿例は準備中です。";
        card.append(empty);
      }
      return card;
    });

    if (cards.length === 0) {
      const empty = document.createElement("p");
      empty.className = "bank-empty";
      empty.textContent = "条件に合う役がありません。";
      elements.yakuList.replaceChildren(empty);
      return;
    }
    elements.yakuList.replaceChildren(...cards);
  }

  function renderYakuMode() {
    elements.handQuestion.hidden = true;
    elements.hanfuQuestion.hidden = true;
    elements.yakuStudy.hidden = false;
    elements.answerForm.hidden = true;
    elements.answerActions.hidden = true;
    elements.feedback.hidden = true;
    elements.yakuSummary.hidden = true;
    elements.questionNumber.textContent = "役図鑑";
    elements.questionTotal.textContent = `${yakuGuide.length}役`;
    renderYakuList();
  }

  function updateModeTabs() {
    elements.modeTabs.forEach((tab) => {
      const selected = tab.dataset.mode === state.mode;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    elements.filters.hidden = state.mode === "yaku";
    elements.yakuFilterWrap.hidden = state.mode !== "hand";
    elements.openBank.disabled = state.mode === "yaku";
  }

  function switchMode(mode) {
    state.mode = mode;
    state.bankPage = 0;
    updateModeTabs();
    if (mode === "yaku") {
      renderYakuMode();
      return;
    }
    const candidates = getFilteredQuestions();
    state.current = candidates.length ? randomChoice(candidates) : activeBank()[0];
    renderQuestion(true);
  }

  function startPracticeForYaku(key) {
    const candidates = handBank.filter((question) =>
      question.yakuNames.includes(key)
    );
    if (candidates.length === 0) {
      showToast("この役の牌姿は準備中です。");
      return;
    }
    state.mode = "hand";
    elements.filterYaku.value = key;
    state.current = randomChoice(candidates);
    state.bankPage = 0;
    updateModeTabs();
    renderQuestion(true);
    document.getElementById("practice").scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  function openBank() {
    if (state.mode === "yaku") return;
    state.bankPage = 0;
    renderBank();
    if (typeof elements.bankDialog.showModal === "function") {
      elements.bankDialog.showModal();
    } else {
      elements.bankDialog.setAttribute("open", "");
    }
  }

  function closeBank() {
    if (typeof elements.bankDialog.close === "function") {
      elements.bankDialog.close();
    } else {
      elements.bankDialog.removeAttribute("open");
    }
  }

  function populateYakuFilter() {
    const keys = [...new Set(handBank.flatMap((question) => question.yakuNames))];
    keys.sort((a, b) => yakuName(a).localeCompare(yakuName(b), "ja"));
    const options = keys.map((key) => {
      const option = document.createElement("option");
      option.value = key;
      option.textContent = yakuName(key);
      return option;
    });
    elements.filterYaku.append(...options);
  }

  elements.answerForm.addEventListener("submit", checkAnswer);
  elements.answerInput.addEventListener("input", () => {
    elements.inputError.hidden = true;
    elements.answerInput.removeAttribute("aria-invalid");
  });
  elements.showAnswer.addEventListener("click", revealAnswer);
  elements.retryQuestion.addEventListener("click", () => renderQuestion(true));
  elements.nextQuestion.addEventListener("click", pickNextQuestion);
  elements.resetStats.addEventListener("click", () => {
    if (!window.confirm("回答数・正答率・苦手問題をリセットしますか？")) return;
    state.stats = { attempts: 0, correct: 0, streak: 0, best: 0, mistakes: {} };
    saveStats();
    renderStats();
    if (elements.filterWeak.checked) pickNextQuestion();
  });

  [elements.filterRange, elements.filterPlayer, elements.filterMethod].forEach((filter) => {
    filter.addEventListener("change", pickNextQuestion);
  });
  elements.filterYaku.addEventListener("change", pickNextQuestion);
  elements.filterWeak.addEventListener("change", pickNextQuestion);
  elements.yakuSearch.addEventListener("input", renderYakuList);
  elements.yakuCategory.addEventListener("change", renderYakuList);

  elements.yakuList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-yaku-key]");
    if (!button) return;
    startPracticeForYaku(button.dataset.yakuKey);
  });

  elements.modeTabs.forEach((tab, index, tabs) => {
    tab.addEventListener("click", () => switchMode(tab.dataset.mode));
    tab.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const direction = event.key === "ArrowRight" ? 1 : -1;
      const nextTab = tabs[(index + direction + tabs.length) % tabs.length];
      switchMode(nextTab.dataset.mode);
      nextTab.focus();
    });
  });

  document.getElementById("open-yaku").addEventListener("click", () => {
    switchMode("yaku");
    document.getElementById("practice").scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  });

  elements.toggleHint.addEventListener("click", () => {
    const willHide = !elements.hintContent.hidden;
    elements.hintContent.hidden = willHide;
    elements.toggleHint.setAttribute("aria-expanded", String(!willHide));
    elements.toggleHint.setAttribute("aria-label", willHide ? "早見表を表示" : "早見表を隠す");
    elements.toggleHint.textContent = willHide ? "+" : "−";
    if (!willHide) setScoreTable(state.tableKey);
  });

  document.querySelector(".header-actions a").addEventListener("click", () => {
    if (elements.hintContent.hidden) elements.toggleHint.click();
  });

  document.querySelectorAll(".table-tab").forEach((tab, index, tabs) => {
    tab.addEventListener("click", () => setScoreTable(tab.dataset.table));
    tab.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const direction = event.key === "ArrowRight" ? 1 : -1;
      const nextTab = tabs[(index + direction + tabs.length) % tabs.length];
      setScoreTable(nextTab.dataset.table);
      nextTab.focus();
    });
  });

  elements.openBank.addEventListener("click", openBank);
  elements.closeBank.addEventListener("click", closeBank);
  elements.bankPrev.addEventListener("click", () => {
    state.bankPage -= 1;
    renderBank();
  });
  elements.bankNext.addEventListener("click", () => {
    state.bankPage += 1;
    renderBank();
  });
  elements.bankPage.addEventListener("change", () => {
    state.bankPage = Number.parseInt(elements.bankPage.value, 10);
    renderBank();
  });
  elements.bankList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-question-id]");
    if (!button) return;
    const selected = activeBank().find((question) => question.id === button.dataset.questionId);
    if (!selected) return;
    state.current = selected;
    renderQuestion(false);
    closeBank();
    document.getElementById("practice").scrollIntoView({ behavior: "smooth", block: "start" });
    elements.answerInput.focus({ preventScroll: true });
  });
  elements.bankDialog.addEventListener("click", (event) => {
    if (event.target === elements.bankDialog) closeBank();
  });

  document.getElementById("bank-total").textContent = scoring.formatNumber(handBank.length);
  document.querySelector(".hero-stamp").setAttribute(
    "aria-label",
    `牌姿${handBank.length}問`
  );
  populateYakuFilter();
  renderStats();
  updateModeTabs();
  renderQuestion(false);
})();