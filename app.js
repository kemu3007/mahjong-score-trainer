(() => {
  "use strict";

  const scoring = window.MahjongScoring;
  const questions = scoring.createQuestionBank();
  const STORAGE_KEY = "mahjong-score-trainer-v1";
  const BANK_PAGE_SIZE = 36;

  const state = {
    current: questions[0],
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
    questionNumber: document.getElementById("question-number"),
    questionTotal: document.getElementById("question-total"),
    questionHan: document.getElementById("question-han"),
    questionFu: document.getElementById("question-fu"),
    conditionPlayer: document.getElementById("condition-player"),
    conditionMethod: document.getElementById("condition-method"),
    filterRange: document.getElementById("filter-range"),
    filterPlayer: document.getElementById("filter-player"),
    filterMethod: document.getElementById("filter-method"),
    filterWeak: document.getElementById("filter-weak"),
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
    openBank: document.getElementById("open-bank"),
    closeBank: document.getElementById("close-bank"),
    bankSummary: document.getElementById("bank-summary"),
    bankList: document.getElementById("bank-list"),
    bankPrev: document.getElementById("bank-prev"),
    bankNext: document.getElementById("bank-next"),
    bankPage: document.getElementById("bank-page"),
    toast: document.getElementById("toast")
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

  function getFilteredQuestions() {
    return questions.filter((question) => {
      if (elements.filterRange.value === "normal" && question.han > 4) return false;
      if (elements.filterRange.value === "limit" && question.han < 5) return false;
      if (elements.filterPlayer.value !== "all" && question.player !== elements.filterPlayer.value) {
        return false;
      }
      if (elements.filterMethod.value !== "all" && question.method !== elements.filterMethod.value) {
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
    let candidates = getFilteredQuestions();

    if (candidates.length === 0 && elements.filterWeak.checked) {
      elements.filterWeak.checked = false;
      candidates = getFilteredQuestions();
      showToast("条件に合う苦手問題はまだありません。すべての問題から出題します。");
    }

    if (candidates.length === 0) {
      showToast("出題できる問題がありません。");
      return;
    }

    let next = candidates[Math.floor(Math.random() * candidates.length)];
    if (candidates.length > 1) {
      while (next.id === state.current.id) {
        next = candidates[Math.floor(Math.random() * candidates.length)];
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
    if (question.method === "ron") return "例：5200 / 5,200";
    if (question.player === "parent") return "例：2000オール";
    return "例：1000/2000";
  }

  function renderQuestion(moveFocus) {
    const question = state.current;
    state.answered = false;
    state.revealed = false;

    elements.questionNumber.textContent = `Q.${String(question.number).padStart(3, "0")}`;
    elements.questionTotal.textContent = `全${questions.length}問`;
    elements.questionHan.textContent = `${question.han}翻`;
    elements.questionFu.textContent = `${question.fu}符`;
    elements.conditionPlayer.textContent = scoring.PLAYERS[question.player];
    elements.conditionMethod.textContent = scoring.METHODS[question.method];
    elements.conditionPlayer.className = `badge badge-player ${question.player}`;
    elements.conditionMethod.className = `badge badge-method ${question.method}`;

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

  function renderFeedback(kind, question, result, reversed = false) {
    elements.feedback.hidden = false;
    elements.feedback.className = `feedback feedback-${kind}`;
    elements.feedbackIcon.textContent = kind === "correct" ? "✓" : kind === "wrong" ? "×" : "?";
    elements.feedbackTitle.textContent =
      kind === "correct" ? "正解です！" : kind === "wrong" ? "惜しい！" : "答えを確認";
    elements.feedbackAnswer.textContent = `正解：${result.display}`;
    elements.orderNote.hidden = !reversed;

    const items = scoring.getCalculationSteps(question, result).map((step) => {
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
    if (state.answered) return;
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
    const isCurrentTable = state.tableKey === `${current.player}-${current.method}`;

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

    // 横スクロールが必要な表では、現在の符の列が見える位置へ移動する。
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
      empty.textContent = "条件に合う問題がありません。苦手だけを解除するか、出題条件を変更してください。";
      elements.bankList.replaceChildren(empty);
      return;
    }

    const buttons = pageQuestions.map((question) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "bank-question";
      button.dataset.questionId = question.id;

      const number = document.createElement("small");
      number.textContent = `Q.${String(question.number).padStart(3, "0")}`;
      const label = document.createElement("strong");
      label.textContent = scoring.getQuestionLabel(question);
      button.append(number, label);
      return button;
    });

    elements.bankList.replaceChildren(...buttons);
  }

  function openBank() {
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
  elements.filterWeak.addEventListener("change", pickNextQuestion);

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
    const selected = questions.find((question) => question.id === button.dataset.questionId);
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

  document.getElementById("bank-total").textContent = scoring.formatNumber(questions.length);
  renderStats();
  renderQuestion(false);
})();