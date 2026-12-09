(function (globalScope) {
  "use strict";

  var TOTAL_QUESTIONS = 10;
  var ONE_DIGIT_CARRY_COUNT = 5;
  var TWO_DIGIT_CARRY_COUNT = 5;

  /* ==================== 1. 工具與題庫生成模組 ==================== */

  function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function shuffleArray(list) {
    var copy = list.slice();
    for (var i = copy.length - 1; i > 0; i -= 1) {
      var j = randomInt(0, i);
      var temp = copy[i];
      copy[i] = copy[j];
      copy[j] = temp;
    }
    return copy;
  }

  function buildHint(question) {
    var totalTens = Math.floor(question.answer / 10);
    var totalOnes = question.answer % 10;

    if (question.isCarry) {
      if (question.tens2 === 0) {
        return (
          "先算個位：" +
          question.ones1 +
          " + " +
          question.ones2 +
          " = " +
          question.onesSum +
          "，滿十寫 " +
          totalOnes +
          " 進 1；再算十位：" +
          question.tens1 +
          " + 進位的 1 = " +
          totalTens +
          "，答案是 " +
          question.answer +
          "。"
        );
      }
      return (
        "先算個位：" +
        question.ones1 +
        " + " +
        question.ones2 +
        " = " +
        question.onesSum +
        "，滿十寫 " +
        totalOnes +
        " 進 1 到十位；再算十位：" +
        question.tens1 +
        " + " +
        question.tens2 +
        " + 1 = " +
        totalTens +
        "，答案是 " +
        question.answer +
        "。"
      );
    }

    if (question.tens2 === 0) {
      return (
        "先算個位：" +
        question.ones1 +
        " + " +
        question.ones2 +
        " = " +
        question.onesSum +
        "（不用進位）；十位是 " +
        totalTens +
        "，答案是 " +
        question.answer +
        "。"
      );
    }

    return (
      "先算個位：" +
      question.ones1 +
      " + " +
      question.ones2 +
      " = " +
      question.onesSum +
      "（不用進位）；再算十位：" +
      question.tens1 +
      " + " +
      question.tens2 +
      " = " +
      totalTens +
      "，答案是 " +
      question.answer +
      "。"
    );
  }

  function generateOptions(answer, isCarry) {
    var candidates = isCarry
      ? [
          answer - 10, // 忘記進位
          answer + 10, // 多加一個十位
          answer - 1,
          answer + 1,
          answer - 2,
          answer + 2,
          answer - 9,
          answer + 9
        ]
      : [
          answer + 10,
          answer - 10,
          answer + 1,
          answer - 1,
          answer + 2,
          answer - 2,
          answer + 11,
          answer - 11
        ];

    var distractors = [];
    for (var i = 0; i < candidates.length; i += 1) {
      var val = candidates[i];
      if (
        val !== answer &&
        val >= 10 &&
        val <= 99 &&
        distractors.indexOf(val) === -1
      ) {
        distractors.push(val);
      }
      if (distractors.length === 3) {
        break;
      }
    }

    // 保底補足 3 個不重複干擾項
    var guard = 0;
    while (distractors.length < 3 && guard < 200) {
      guard += 1;
      var fallback = randomInt(10, 99);
      if (fallback !== answer && distractors.indexOf(fallback) === -1) {
        distractors.push(fallback);
      }
    }

    return shuffleArray([answer].concat(distractors));
  }

  function createQuestion(requireTwoDigitSecond) {
    var ones1 = randomInt(1, 9);
    var ones2 = randomInt(10 - ones1, 9);
    var tens1;
    var tens2;

    if (requireTwoDigitSecond) {
      tens1 = randomInt(1, 7);
      tens2 = randomInt(1, 8 - tens1);
    } else {
      tens1 = randomInt(1, 8);
      tens2 = 0;
    }

    var isCarry = true;
    var num1 = tens1 * 10 + ones1;
    var num2 = tens2 * 10 + ones2;
    var answer = num1 + num2;
    var onesSum = ones1 + ones2;

    var question = {
      id: num1 + "+" + num2,
      num1: num1,
      num2: num2,
      answer: answer,
      isCarry: isCarry,
      tens1: tens1,
      ones1: ones1,
      tens2: tens2,
      ones2: ones2,
      onesSum: onesSum,
      options: generateOptions(answer, isCarry),
      hint: ""
    };

    question.hint = buildHint(question);
    return question;
  }

  function buildRoundQuestions() {
    var usedIds = {};
    var questions = [];

    function pickUnique(requireTwoDigitSecond, count) {
      var added = 0;
      var attempts = 0;
      while (added < count && attempts < 500) {
        attempts += 1;
        var q = createQuestion(requireTwoDigitSecond);
        if (!usedIds[q.id]) {
          usedIds[q.id] = true;
          questions.push(q);
          added += 1;
        }
      }
    }

    // 全部為 100 以內進位加法：先 5 題「兩位數 + 一位數」，再 5 題「兩位數 + 兩位數」
    pickUnique(false, ONE_DIGIT_CARRY_COUNT);
    pickUnique(true, TWO_DIGIT_CARRY_COUNT);

    return questions;
  }

  /* ==================== 2. 遊戲狀態管理 ==================== */

  var gameState = {
    screen: "start",
    questions: [],
    currentIndex: 0,
    score: 0,
    isAnswered: false,
    selectedOption: null,
    wrongQuestions: []
  };

  var animationTimers = [];
  var audioCtx = null;
  var confettiRaf = null;
  var flyingStarRaf = null;
  var activeFlyingStar = null;

  function clearBlockTimers() {
    for (var i = 0; i < animationTimers.length; i += 1) {
      clearTimeout(animationTimers[i]);
    }
    animationTimers = [];
  }

  function clearCelebrationEffects() {
    if (confettiRaf !== null) {
      cancelAnimationFrame(confettiRaf);
      confettiRaf = null;
    }
    if (flyingStarRaf !== null) {
      cancelAnimationFrame(flyingStarRaf);
      flyingStarRaf = null;
    }
    if (activeFlyingStar && activeFlyingStar.parentNode) {
      activeFlyingStar.parentNode.removeChild(activeFlyingStar);
    }
    activeFlyingStar = null;
    if (dom && dom.confettiCanvas) {
      var ctx = dom.confettiCanvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, dom.confettiCanvas.width, dom.confettiCanvas.height);
      }
    }
  }

  function getAudioContext() {
    var AudioCtx = globalScope.AudioContext || globalScope.webkitAudioContext;
    if (!AudioCtx) {
      return null;
    }
    if (!audioCtx) {
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === "suspended" && typeof audioCtx.resume === "function") {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function playTone(ctx, freq, startOffset, duration, type, volume) {
    var now = ctx.currentTime;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || "triangle";
    osc.frequency.setValueAtTime(freq, now + startOffset);
    gain.gain.setValueAtTime(0.0001, now + startOffset);
    gain.gain.linearRampToValueAtTime(volume || 0.16, now + startOffset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.02);
  }

  function playCorrectSound() {
    try {
      var ctx = getAudioContext();
      if (!ctx) {
        return;
      }
      // 明亮愉快的上行音階：C5 -> E5 -> G5 -> C6
      playTone(ctx, 523.25, 0.0, 0.14, "triangle", 0.16);
      playTone(ctx, 659.25, 0.08, 0.14, "triangle", 0.16);
      playTone(ctx, 783.99, 0.16, 0.16, "triangle", 0.17);
      playTone(ctx, 1046.5, 0.25, 0.3, "sine", 0.18);
    } catch (e) {
      // 忽略瀏覽器音效限制
    }
  }

  function playStarLandSound() {
    try {
      var ctx = getAudioContext();
      if (!ctx) {
        return;
      }
      playTone(ctx, 1318.5, 0.0, 0.18, "sine", 0.12);
    } catch (e) {
      // 忽略瀏覽器音效限制
    }
  }

  function launchConfetti() {
    if (!dom || !dom.confettiCanvas || typeof globalScope.requestAnimationFrame !== "function") {
      return;
    }
    var canvas = dom.confettiCanvas;
    var ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    if (confettiRaf !== null) {
      cancelAnimationFrame(confettiRaf);
      confettiRaf = null;
    }

    var width = globalScope.innerWidth || 1024;
    var height = globalScope.innerHeight || 768;
    canvas.width = width;
    canvas.height = height;

    var colors = ["#facc15", "#22c55e", "#3b82f6", "#ef4444", "#f97316", "#ec4899"];
    var pieces = [];
    var originX = width * 0.5;
    var originY = height * 0.48;

    for (var i = 0; i < 68; i += 1) {
      var angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.15;
      var speed = 5 + Math.random() * 9;
      pieces.push({
        x: originX + (Math.random() - 0.5) * 140,
        y: originY + (Math.random() - 0.5) * 40,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        size: 7 + Math.random() * 7,
        aspect: 0.55 + Math.random() * 0.6,
        color: colors[i % colors.length],
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.25,
        alpha: 1
      });
    }

    var startTime = null;
    var duration = 1550;

    function tick(timestamp) {
      if (startTime === null) {
        startTime = timestamp;
      }
      var elapsed = timestamp - startTime;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (var j = 0; j < pieces.length; j += 1) {
        var p = pieces[j];
        p.vy += 0.28;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.spin;
        if (elapsed > duration * 0.65) {
          p.alpha = Math.max(0, 1 - (elapsed - duration * 0.65) / (duration * 0.35));
        }

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, (-p.size * p.aspect) / 2, p.size, p.size * p.aspect);
        ctx.restore();
      }

      if (elapsed < duration) {
        confettiRaf = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        confettiRaf = null;
      }
    }

    confettiRaf = requestAnimationFrame(tick);
  }

  function animateEarnedStar(sourceEl) {
    var targetIndex = gameState.score - 1;
    var targetEl =
      dom && dom.hudStarRack && dom.hudStarRack.children
        ? dom.hudStarRack.children[targetIndex]
        : null;

    if (
      !sourceEl ||
      !targetEl ||
      typeof globalScope.requestAnimationFrame !== "function"
    ) {
      updateScoreStars(true);
      return;
    }

    if (flyingStarRaf !== null) {
      cancelAnimationFrame(flyingStarRaf);
      flyingStarRaf = null;
    }
    if (activeFlyingStar && activeFlyingStar.parentNode) {
      activeFlyingStar.parentNode.removeChild(activeFlyingStar);
    }

    var startRect = sourceEl.getBoundingClientRect();
    var endRect = targetEl.getBoundingClientRect();
    var startX = startRect.left + startRect.width / 2;
    var startY = startRect.top + startRect.height / 2;
    var endX = endRect.left + endRect.width / 2;
    var endY = endRect.top + endRect.height / 2;

    var starHolder = document.createElement("div");
    starHolder.className = "flying-star";
    starHolder.setAttribute("aria-hidden", "true");
    starHolder.appendChild(createStarSvg(true, false));
    document.body.appendChild(starHolder);
    activeFlyingStar = starHolder;

    var startTime = null;
    var duration = 680;

    function step(timestamp) {
      if (startTime === null) {
        startTime = timestamp;
      }
      var rawProgress = Math.min(1, (timestamp - startTime) / duration);
      var ease = 1 - Math.pow(1 - rawProgress, 3);
      var arcY = -Math.sin(rawProgress * Math.PI) * 68;
      var curX = startX + (endX - startX) * ease;
      var curY = startY + (endY - startY) * ease + arcY;
      var scale = 2.35 - 1.35 * ease;
      var rotateDeg = (1 - ease) * -28;

      starHolder.style.transform =
        "translate3d(" +
        curX.toFixed(1) +
        "px, " +
        curY.toFixed(1) +
        "px, 0) scale(" +
        scale.toFixed(3) +
        ") rotate(" +
        rotateDeg.toFixed(1) +
        "deg)";

      if (rawProgress < 1) {
        flyingStarRaf = requestAnimationFrame(step);
      } else {
        flyingStarRaf = null;
        if (starHolder.parentNode) {
          starHolder.parentNode.removeChild(starHolder);
        }
        activeFlyingStar = null;
        updateScoreStars(true);
        playStarLandSound();
      }
    }

    flyingStarRaf = requestAnimationFrame(step);
  }

  /* ==================== 3. DOM 參照與渲染邏輯 ==================== */

  var dom = null;

  function cacheDom() {
    dom = {
      screenStart: document.getElementById("screen-start"),
      screenGame: document.getElementById("screen-game"),
      screenResult: document.getElementById("screen-result"),
      confettiCanvas: document.getElementById("confetti-canvas"),

      startBtn: document.getElementById("start-btn"),
      questionCounter: document.getElementById("question-counter"),
      carryBadge: document.getElementById("carry-badge"),
      scoreDisplay: document.getElementById("score-display"),
      hudStarRack: document.getElementById("hud-star-rack"),
      progressBar: document.getElementById("progress-bar"),
      progressFill: document.getElementById("progress-fill"),

      questionHeading: document.getElementById("question-heading"),
      horizontalEq: document.getElementById("horizontal-eq"),
      carryBox: document.getElementById("carry-box"),
      vTens1: document.getElementById("v-tens-1"),
      vOnes1: document.getElementById("v-ones-1"),
      vTens2: document.getElementById("v-tens-2"),
      vOnes2: document.getElementById("v-ones-2"),
      vAnsTens: document.getElementById("v-ans-tens"),
      vAnsOnes: document.getElementById("v-ans-ones"),

      animateBtn: document.getElementById("animate-btn"),
      tensRow1: document.getElementById("tens-row-1"),
      tensRow2: document.getElementById("tens-row-2"),
      onesRow1: document.getElementById("ones-row-1"),
      onesRow2: document.getElementById("ones-row-2"),
      carryRodSlot: document.getElementById("carry-rod-slot"),
      blocksCaption: document.getElementById("blocks-caption"),

      optionsGrid: document.getElementById("options-grid"),
      optionBtns: Array.prototype.slice.call(document.querySelectorAll(".option-btn")),

      feedbackBox: document.getElementById("feedback-box"),
      feedbackBadge: document.getElementById("feedback-badge"),
      feedbackTitle: document.getElementById("feedback-title"),
      feedbackHint: document.getElementById("feedback-hint"),
      nextBtn: document.getElementById("next-btn"),

      resultTitle: document.getElementById("result-title"),
      resultCorrect: document.getElementById("result-correct"),
      resultTotal: document.getElementById("result-total"),
      resultScore: document.getElementById("result-score"),
      resultStarRack: document.getElementById("result-star-rack"),
      perfectBanner: document.getElementById("perfect-banner"),
      wrongReviewSection: document.getElementById("wrong-review-section"),
      wrongHeading: document.getElementById("wrong-heading"),
      wrongList: document.getElementById("wrong-list"),
      playAgainBtn: document.getElementById("play-again-btn")
    };
  }

  function showScreen(targetScreen) {
    gameState.screen = targetScreen;
    dom.screenStart.hidden = targetScreen !== "start";
    dom.screenGame.hidden = targetScreen !== "playing";
    dom.screenResult.hidden = targetScreen !== "result";
  }

  function createTenRod(isSecond, isCarryRod) {
    var rod = document.createElement("div");
    rod.className = "ten-rod";
    if (isSecond) {
      rod.classList.add("is-second");
    }
    if (isCarryRod) {
      rod.classList.add("is-carry-rod");
    }
    rod.setAttribute("aria-hidden", "true");
    return rod;
  }

  function createOneCube(isSecond) {
    var cube = document.createElement("div");
    cube.className = "one-cube";
    if (isSecond) {
      cube.classList.add("is-second");
    }
    cube.setAttribute("aria-hidden", "true");
    return cube;
  }

  function renderBlocksInitial(question) {
    clearBlockTimers();

    dom.tensRow1.innerHTML = "";
    dom.tensRow2.innerHTML = "";
    dom.onesRow1.innerHTML = "";
    dom.onesRow2.innerHTML = "";
    dom.carryRodSlot.innerHTML = "";
    dom.carryRodSlot.classList.remove("has-carry");

    for (var t1 = 0; t1 < question.tens1; t1 += 1) {
      dom.tensRow1.appendChild(createTenRod(false, false));
    }

    if (question.tens2 === 0) {
      var emptyTens = document.createElement("span");
      emptyTens.className = "blocks-empty";
      emptyTens.textContent = "（十位沒有）";
      dom.tensRow2.appendChild(emptyTens);
    } else {
      for (var t2 = 0; t2 < question.tens2; t2 += 1) {
        dom.tensRow2.appendChild(createTenRod(true, false));
      }
    }

    for (var o1 = 0; o1 < question.ones1; o1 += 1) {
      dom.onesRow1.appendChild(createOneCube(false));
    }
    for (var o2 = 0; o2 < question.ones2; o2 += 1) {
      dom.onesRow2.appendChild(createOneCube(true));
    }

    dom.animateBtn.textContent = "▶ 看數粒動畫";
    dom.blocksCaption.textContent =
      "綠條代表十位（每條 10），黃粒代表個位（每粒 1）。按「看數粒動畫」觀看進位過程。";
  }

  function playBlocksAnimation() {
    var question = gameState.questions[gameState.currentIndex];
    if (!question) {
      return;
    }

    renderBlocksInitial(question);
    dom.animateBtn.textContent = "↻ 再看一次動畫";

    var allOnes = Array.prototype.slice.call(
      dom.onesRow1.querySelectorAll(".one-cube")
    ).concat(
      Array.prototype.slice.call(dom.onesRow2.querySelectorAll(".one-cube"))
    );

    // 步驟 1：個位合併
    animationTimers.push(
      setTimeout(function () {
        for (var i = 0; i < allOnes.length; i += 1) {
          allOnes[i].classList.add("is-merging");
        }
        dom.blocksCaption.textContent =
          "步驟 1：先把個位數粒合起來，" +
          question.ones1 +
          " + " +
          question.ones2 +
          " = " +
          question.onesSum +
          " 粒。";
      }, 80)
    );

    if (question.isCarry) {
      // 步驟 2：選取滿 10 粒準備進位
      animationTimers.push(
        setTimeout(function () {
          for (var i = 0; i < 10 && i < allOnes.length; i += 1) {
            allOnes[i].classList.remove("is-merging");
            allOnes[i].classList.add("is-bundling");
          }
          dom.blocksCaption.textContent =
            "步驟 2：個位滿 10 粒了！這 10 粒準備合體變成 1 條十位條。";
        }, 950)
      );

      // 步驟 3：10 粒變 1 條移至十位，並亮起直式進位格
      animationTimers.push(
        setTimeout(function () {
          for (var i = 0; i < 10 && i < allOnes.length; i += 1) {
            allOnes[i].classList.remove("is-bundling");
            allOnes[i].classList.add("is-bundled");
          }

          dom.carryRodSlot.classList.add("has-carry");
          dom.carryRodSlot.appendChild(createTenRod(false, true));
          var carryLabel = document.createElement("span");
          carryLabel.className = "carry-rod-label";
          carryLabel.textContent = "進位 +1 條";
          dom.carryRodSlot.appendChild(carryLabel);

          dom.carryBox.textContent = "1";
          dom.carryBox.classList.add("is-visible");

          dom.blocksCaption.textContent =
            "步驟 3：10 粒換成 1 條進到十位！直式十位右下角紅框記下「1」。";
        }, 1850)
      );

      // 步驟 4：總數結果提示
      animationTimers.push(
        setTimeout(function () {
          var allRods = dom.screenGame.querySelectorAll(".ten-rod");
          for (var r = 0; r < allRods.length; r += 1) {
            allRods[r].classList.add("is-result-glow");
          }
          for (var k = 10; k < allOnes.length; k += 1) {
            allOnes[k].classList.remove("is-merging");
            allOnes[k].classList.add("is-result-glow");
          }
          var totalTens = Math.floor(question.answer / 10);
          var remainOnes = question.answer % 10;
          dom.blocksCaption.textContent = gameState.isAnswered
            ? "完成：十位共 " +
              totalTens +
              " 條，個位剩 " +
              remainOnes +
              " 粒，合起來是 " +
              question.answer +
              "！"
            : "完成：十位共 " +
              totalTens +
              " 條，個位剩 " +
              remainOnes +
              " 粒，數一數合起來是多少？";
        }, 2750)
      );
    } else {
      // 不進位：直接亮起總數
      animationTimers.push(
        setTimeout(function () {
          var allRods = dom.screenGame.querySelectorAll(".ten-rod");
          for (var r = 0; r < allRods.length; r += 1) {
            allRods[r].classList.add("is-result-glow");
          }
          for (var k = 0; k < allOnes.length; k += 1) {
            allOnes[k].classList.remove("is-merging");
            allOnes[k].classList.add("is-result-glow");
          }
          var totalTens = Math.floor(question.answer / 10);
          var totalOnes = question.answer % 10;
          dom.blocksCaption.textContent = gameState.isAnswered
            ? "完成：個位 " +
              totalOnes +
              " 粒不到 10 不用進位，十位共 " +
              totalTens +
              " 條，合起來是 " +
              question.answer +
              "！"
            : "完成：個位 " +
              totalOnes +
              " 粒不到 10 不用進位，十位共 " +
              totalTens +
              " 條，合起來是多少？";
        }, 1050)
      );
    }
  }

  function createStarSvg(isEarned, isPop) {
    var svgNS = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute(
      "class",
      "star-icon " + (isEarned ? "is-earned" : "is-empty") + (isPop ? " is-pop" : "")
    );
    svg.setAttribute("aria-hidden", "true");

    var path = document.createElementNS(svgNS, "path");
    path.setAttribute(
      "d",
      "M12 2.4 L14.9 8.4 L21.5 9.3 L16.7 13.9 L17.9 20.5 L12 17.3 L6.1 20.5 L7.3 13.9 L2.5 9.3 L9.1 8.4 Z"
    );
    path.setAttribute("stroke-linejoin", "round");
    svg.appendChild(path);
    return svg;
  }

  function renderStarRack(containerEl, earnedCount, totalCount, newlyEarnedIndex) {
    if (!containerEl) {
      return;
    }
    containerEl.innerHTML = "";
    for (var i = 0; i < totalCount; i += 1) {
      var isEarned = i < earnedCount;
      var isPop = isEarned && i === newlyEarnedIndex;
      containerEl.appendChild(createStarSvg(isEarned, isPop));
    }
  }

  function updateScoreStars(newlyEarned) {
    var earned = gameState.score;
    var popIndex = newlyEarned ? earned - 1 : -1;
    renderStarRack(dom.hudStarRack, earned, TOTAL_QUESTIONS, popIndex);
    dom.scoreDisplay.setAttribute(
      "aria-label",
      "目前得到 " + earned + " 顆星星，共 " + TOTAL_QUESTIONS + " 顆"
    );
  }

  function updateHud() {
    var qNum = gameState.currentIndex + 1;
    var question = gameState.questions[gameState.currentIndex];
    var percent = Math.round((qNum / TOTAL_QUESTIONS) * 100);

    dom.questionCounter.textContent = "第 " + qNum + " / " + TOTAL_QUESTIONS + " 題";
    updateScoreStars(false);
    dom.progressBar.setAttribute("aria-valuenow", String(qNum));
    dom.progressFill.style.width = percent + "%";

    dom.carryBadge.textContent =
      question.tens2 === 0 ? "兩位數 + 一位數（進位）" : "兩位數 + 兩位數（進位）";
    dom.carryBadge.classList.add("is-carry-mode");
  }

  function renderCurrentQuestion() {
    var question = gameState.questions[gameState.currentIndex];
    gameState.isAnswered = false;
    gameState.selectedOption = null;

    updateHud();

    // 直式顯示
    dom.horizontalEq.textContent = question.num1 + " + " + question.num2 + " = ?";
    dom.carryBox.textContent = "";
    dom.carryBox.classList.remove("is-visible");
    dom.vTens1.textContent = String(question.tens1);
    dom.vOnes1.textContent = String(question.ones1);
    dom.vTens2.textContent = question.tens2 === 0 ? "" : String(question.tens2);
    dom.vOnes2.textContent = String(question.ones2);

    dom.vAnsTens.textContent = "?";
    dom.vAnsOnes.textContent = "?";
    dom.vAnsTens.className = "v-cell v-answer-digit";
    dom.vAnsOnes.className = "v-cell v-answer-digit";

    // 數粒初始畫面
    renderBlocksInitial(question);

    // 選項重置並解鎖
    for (var i = 0; i < dom.optionBtns.length; i += 1) {
      var btn = dom.optionBtns[i];
      var val = question.options[i];
      btn.disabled = false;
      btn.className = "option-btn";
      btn.setAttribute("data-value", String(val));
      btn.setAttribute("aria-label", "選項 " + (i + 1) + "，答案 " + val);
      btn.querySelector(".option-value").textContent = String(val);
      btn.querySelector(".option-mark").textContent = "";
    }

    // 隱藏回饋面板
    dom.feedbackBox.hidden = true;
    dom.feedbackBox.className = "feedback-box";
    dom.feedbackBadge.textContent = "";
    dom.feedbackTitle.textContent = "";
    dom.feedbackHint.textContent = "";
  }

  /* ==================== 4. 作答、計分與切題流程 ==================== */

  function submitAnswer(optionIndex) {
    // 優先鎖定狀態，避免快速雙擊或重複鍵盤觸發造成重複計分
    if (gameState.screen !== "playing" || gameState.isAnswered) {
      return;
    }
    var question = gameState.questions[gameState.currentIndex];
    if (!question || optionIndex < 0 || optionIndex >= question.options.length) {
      return;
    }

    gameState.isAnswered = true;
    var chosenValue = question.options[optionIndex];
    gameState.selectedOption = chosenValue;
    var isCorrect = chosenValue === question.answer;

    if (isCorrect) {
      gameState.score += 1;
    } else {
      gameState.wrongQuestions.push({
        questionNumber: gameState.currentIndex + 1,
        num1: question.num1,
        num2: question.num2,
        selectedAnswer: chosenValue,
        correctAnswer: question.answer,
        hint: question.hint
      });
    }

    // 若答對：先暫時顯示原本星星數，待飛星動畫抵達右上角後點亮新星星
    if (isCorrect) {
      renderStarRack(dom.hudStarRack, gameState.score - 1, TOTAL_QUESTIONS, -1);
      dom.scoreDisplay.setAttribute(
        "aria-label",
        "目前得到 " + gameState.score + " 顆星星，共 " + TOTAL_QUESTIONS + " 顆"
      );
      playCorrectSound();
      launchConfetti();
      animateEarnedStar(dom.optionBtns[optionIndex]);
    } else {
      updateScoreStars(false);
    }

    // 鎖定所有選項按鈕並標示圖文狀態
    for (var i = 0; i < dom.optionBtns.length; i += 1) {
      var btn = dom.optionBtns[i];
      var btnVal = question.options[i];
      btn.disabled = true;

      if (btnVal === question.answer) {
        btn.classList.add("is-correct");
        btn.querySelector(".option-mark").textContent = "✓";
      } else if (i === optionIndex && !isCorrect) {
        btn.classList.add("is-wrong");
        btn.querySelector(".option-mark").textContent = "✕";
      } else {
        btn.classList.add("is-dimmed");
      }
    }

    // 直式填入答案並顯示進位
    dom.horizontalEq.textContent =
      question.num1 + " + " + question.num2 + " = " + question.answer;
    dom.vAnsTens.textContent = String(Math.floor(question.answer / 10));
    dom.vAnsOnes.textContent = String(question.answer % 10);
    var ansClass = isCorrect ? "is-revealed" : "is-revealed-wrong";
    dom.vAnsTens.classList.add(ansClass);
    dom.vAnsOnes.classList.add(ansClass);
    if (question.isCarry) {
      dom.carryBox.textContent = "1";
      dom.carryBox.classList.add("is-visible");
    }

    // 顯示文字＋視覺回饋
    dom.feedbackBox.hidden = false;
    dom.feedbackBox.classList.add(isCorrect ? "is-correct" : "is-wrong");

    if (isCorrect) {
      dom.feedbackBadge.textContent = "✓ 答對了";
      dom.feedbackTitle.textContent = "太棒了！答案是 " + question.answer + "，得到 1 顆星星 ★！";
    } else {
      dom.feedbackBadge.textContent = "✕ 答錯了";
      dom.feedbackTitle.textContent =
        "你選了 " + chosenValue + "，正確答案是 " + question.answer + "（本題沒有星星）。";
    }
    dom.feedbackHint.textContent = "💡 " + question.hint;

    var isLastQuestion = gameState.currentIndex === gameState.questions.length - 1;
    dom.nextBtn.textContent = isLastQuestion ? "查看結果" : "下一題";

    // 將焦點移至回饋面板，避免選項停用後鍵盤焦點遺失，同時防止誤跳題
    dom.feedbackBox.focus();
  }

  function showResultScreen() {
    clearBlockTimers();
    clearCelebrationEffects();
    showScreen("result");

    dom.resultCorrect.textContent = String(gameState.score);
    dom.resultTotal.textContent = String(TOTAL_QUESTIONS);
    dom.resultScore.textContent = String(gameState.score);
    renderStarRack(dom.resultStarRack, gameState.score, TOTAL_QUESTIONS, -1);

    dom.wrongList.innerHTML = "";

    if (gameState.wrongQuestions.length === 0) {
      dom.perfectBanner.hidden = false;
      dom.wrongReviewSection.hidden = true;
    } else {
      dom.perfectBanner.hidden = true;
      dom.wrongReviewSection.hidden = false;
      dom.wrongHeading.textContent =
        "錯題回顧（共 " + gameState.wrongQuestions.length + " 題）";

      for (var i = 0; i < gameState.wrongQuestions.length; i += 1) {
        var item = gameState.wrongQuestions[i];

        var card = document.createElement("article");
        card.className = "wrong-item";

        var topRow = document.createElement("div");
        topRow.className = "wrong-item-top";

        var qTitle = document.createElement("div");
        qTitle.className = "wrong-q-title";
        qTitle.textContent =
          "第 " + item.questionNumber + " 題：" + item.num1 + " + " + item.num2;

        var badges = document.createElement("div");
        badges.className = "wrong-badges";

        var wrongPill = document.createElement("span");
        wrongPill.className = "review-pill review-pill--wrong";
        wrongPill.textContent = "✕ 你的答案：" + item.selectedAnswer;

        var correctPill = document.createElement("span");
        correctPill.className = "review-pill review-pill--correct";
        correctPill.textContent = "✓ 正確答案：" + item.correctAnswer;

        badges.appendChild(wrongPill);
        badges.appendChild(correctPill);
        topRow.appendChild(qTitle);
        topRow.appendChild(badges);

        var hintPara = document.createElement("p");
        hintPara.className = "wrong-hint";
        hintPara.textContent = "💡 提示：" + item.hint;

        card.appendChild(topRow);
        card.appendChild(hintPara);
        dom.wrongList.appendChild(card);
      }
    }

    dom.resultTitle.setAttribute("tabindex", "-1");
    dom.resultTitle.focus();
  }

  function advanceQuestion() {
    if (gameState.screen !== "playing" || !gameState.isAnswered) {
      return;
    }
    clearBlockTimers();
    clearCelebrationEffects();

    if (gameState.currentIndex < gameState.questions.length - 1) {
      gameState.currentIndex += 1;
      renderCurrentQuestion();
      dom.questionHeading.setAttribute("tabindex", "-1");
      dom.questionHeading.focus();
    } else {
      showResultScreen();
    }
  }

  function startNewRound() {
    clearBlockTimers();
    clearCelebrationEffects();

    gameState.questions = buildRoundQuestions();
    gameState.currentIndex = 0;
    gameState.score = 0;
    gameState.isAnswered = false;
    gameState.selectedOption = null;
    gameState.wrongQuestions = [];

    if (dom && dom.wrongList) {
      dom.wrongList.innerHTML = "";
    }

    showScreen("playing");
    renderCurrentQuestion();
    dom.questionHeading.setAttribute("tabindex", "-1");
    dom.questionHeading.focus();
  }

  /* ==================== 5. 事件綁定（點擊與鍵盤無障礙） ==================== */

  function bindEvents() {
    dom.startBtn.addEventListener("click", function () {
      startNewRound();
    });

    dom.animateBtn.addEventListener("click", function () {
      playBlocksAnimation();
    });

    for (var i = 0; i < dom.optionBtns.length; i += 1) {
      (function (idx) {
        dom.optionBtns[idx].addEventListener("click", function () {
          submitAnswer(idx);
        });
      })(i);
    }

    dom.nextBtn.addEventListener("click", function () {
      advanceQuestion();
    });

    dom.playAgainBtn.addEventListener("click", function () {
      startNewRound();
    });

    document.addEventListener("keydown", function (event) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      if (gameState.screen === "playing") {
        // 數字鍵 1-4 快速作答
        if (
          !gameState.isAnswered &&
          (event.key === "1" || event.key === "2" || event.key === "3" || event.key === "4")
        ) {
          event.preventDefault();
          submitAnswer(Number(event.key) - 1);
          return;
        }

        // 方向鍵在選項按鈕之間移動焦點
        var activeIdx = dom.optionBtns.indexOf(document.activeElement);
        if (activeIdx !== -1) {
          if (event.key === "ArrowRight" || event.key === "ArrowDown") {
            event.preventDefault();
            var nextIdx = (activeIdx + 1) % dom.optionBtns.length;
            dom.optionBtns[nextIdx].focus();
          } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
            event.preventDefault();
            var prevIdx = (activeIdx - 1 + dom.optionBtns.length) % dom.optionBtns.length;
            dom.optionBtns[prevIdx].focus();
          }
        }
      }
    });
  }

  function init() {
    if (typeof document === "undefined") {
      return;
    }
    cacheDom();
    bindEvents();
    showScreen("start");
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", init);
    } else {
      init();
    }
  }

  // 匯出純邏輯與狀態檢視介面以便驗證測試
  globalScope.AdditionGame = {
    TOTAL_QUESTIONS: TOTAL_QUESTIONS,
    buildRoundQuestions: buildRoundQuestions,
    createQuestion: createQuestion,
    generateOptions: generateOptions,
    getState: function () {
      return gameState;
    },
    startNewRound: startNewRound,
    submitAnswer: submitAnswer,
    advanceQuestion: advanceQuestion
  };
})(typeof window !== "undefined" ? window : globalThis);
