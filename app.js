(() => {
  "use strict";

  const TOTAL_COMBINATIONS = 8_145_060;
  const WIN_PROBABILITY = 1 / TOTAL_COMBINATIONS;
  const TRIAL_COUNT = 10_000;
  const DAYS_PER_YEAR = 365.2425;
  const SATURDAY = 6;
  const DISTRIBUTION_BUCKETS = [
    { label: "0–2.5만 년", min: 0, max: 25_000 },
    { label: "2.5–7.5만 년", min: 25_000, max: 75_000 },
    { label: "7.5–15만 년", min: 75_000, max: 150_000 },
    { label: "15–30만 년", min: 150_000, max: 300_000 },
    { label: "30만 년 초과", min: 300_000, max: Infinity },
  ];

  const selected = new Set();
  const elements = {
    numberGrid: document.querySelector("#numberGrid"),
    selectionCount: document.querySelector("#selectionCount"),
    selectedNumbers: document.querySelector("#selectedNumbers"),
    resetButton: document.querySelector("#resetButton"),
    runButton: document.querySelector("#runButton"),
    rerunButton: document.querySelector("#rerunButton"),
    statusMessage: document.querySelector("#statusMessage"),
    drawSchedule: document.querySelector("#drawSchedule"),
    results: document.querySelector("#results"),
    winningDate: document.querySelector("#winningDate"),
    elapsedPeriod: document.querySelector("#elapsedPeriod"),
    winningRound: document.querySelector("#winningRound"),
    resultNumbers: document.querySelector("#resultNumbers"),
    statCards: document.querySelector("#statCards"),
    distributionBars: document.querySelector("#distributionBars"),
    distributionTotal: document.querySelector("#distributionTotal"),
  };

  function getBallClass(number) {
    if (number <= 10) return "ball-yellow";
    if (number <= 20) return "ball-blue";
    if (number <= 30) return "ball-red";
    if (number <= 40) return "ball-gray";
    return "ball-green";
  }

  function formatNumber(value) {
    return Math.round(value).toLocaleString("ko-KR");
  }

  function renderBall(number) {
    return `<span class="number-chip ${getBallClass(number)}">${number}</span>`;
  }

  function renderNumberGrid() {
    elements.numberGrid.replaceChildren();

    for (let number = 1; number <= 45; number += 1) {
      const button = document.createElement("button");
      const isSelected = selected.has(number);
      const isUnavailable = selected.size === 6 && !isSelected;

      button.type = "button";
      button.className = `number-button ${getBallClass(number)}${isSelected ? " is-selected" : ""}${
        isUnavailable ? " is-unavailable" : ""
      }`;
      button.textContent = String(number);
      button.setAttribute("aria-pressed", String(isSelected));
      button.setAttribute("aria-label", `${number}번${isSelected ? ", 선택됨" : ""}`);
      button.addEventListener("click", () => toggleNumber(number));
      elements.numberGrid.append(button);
    }
  }

  function renderSelection() {
    const numbers = [...selected].sort((a, b) => a - b);
    elements.selectionCount.textContent = String(numbers.length);
    elements.runButton.disabled = numbers.length !== 6;
    elements.selectedNumbers.innerHTML = numbers.length
      ? numbers.map(renderBall).join("")
      : '<span class="empty-selection">숫자 6개를 선택해 주세요</span>';
  }

  function toggleNumber(number) {
    if (selected.has(number)) {
      selected.delete(number);
      setStatus("");
    } else if (selected.size < 6) {
      selected.add(number);
      setStatus("");
    } else {
      setStatus("번호는 정확히 6개만 선택할 수 있어요.");
      return;
    }

    renderNumberGrid();
    renderSelection();
  }

  function resetSelection() {
    selected.clear();
    elements.results.hidden = true;
    setStatus("");
    renderNumberGrid();
    renderSelection();
  }

  function setStatus(message, type = "") {
    elements.statusMessage.textContent = message;
    elements.statusMessage.classList.toggle("is-success", type === "success");
  }

  function getKoreanToday() {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const dateParts = Object.fromEntries(
      parts.filter((part) => part.type !== "literal").map((part) => [part.type, Number(part.value)]),
    );
    return { year: dateParts.year, month: dateParts.month, day: dateParts.day };
  }

  // These paired functions use a proleptic Gregorian calendar and work beyond Date's year range.
  function daysFromCivil({ year, month, day }) {
    let adjustedYear = year;
    if (month <= 2) adjustedYear -= 1;
    const era = Math.floor(adjustedYear / 400);
    const yearOfEra = adjustedYear - era * 400;
    const monthPrime = month > 2 ? month - 3 : month + 9;
    const dayOfYear = Math.floor((153 * monthPrime + 2) / 5) + day - 1;
    const dayOfEra =
      yearOfEra * 365 +
      Math.floor(yearOfEra / 4) -
      Math.floor(yearOfEra / 100) +
      dayOfYear;
    return era * 146_097 + dayOfEra - 719_468;
  }

  function civilFromDays(daysSinceEpoch) {
    const shiftedDays = daysSinceEpoch + 719_468;
    const era = Math.floor(shiftedDays / 146_097);
    const dayOfEra = shiftedDays - era * 146_097;
    const yearOfEra = Math.floor(
      (dayOfEra - Math.floor(dayOfEra / 1_460) + Math.floor(dayOfEra / 36_524) - Math.floor(dayOfEra / 146_096)) / 365,
    );
    let year = yearOfEra + era * 400;
    const dayOfYear =
      dayOfEra -
      (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
    const monthPrime = Math.floor((5 * dayOfYear + 2) / 153);
    const day = dayOfYear - Math.floor((153 * monthPrime + 2) / 5) + 1;
    const month = monthPrime < 10 ? monthPrime + 3 : monthPrime - 9;
    if (month <= 2) year += 1;
    return { year, month, day };
  }

  function addDays(date, days) {
    return civilFromDays(daysFromCivil(date) + days);
  }

  function dayOfWeek(date) {
    return ((daysFromCivil(date) + 4) % 7 + 7) % 7;
  }

  function getFirstDrawDate(today) {
    const daysUntilSaturday = (SATURDAY - dayOfWeek(today) + 7) % 7;
    return addDays(today, daysUntilSaturday);
  }

  function formatCivilDate(date) {
    return `${formatNumber(date.year)}년 ${date.month}월 ${date.day}일`;
  }

  function formatYears(days) {
    const years = days / DAYS_PER_YEAR;
    const digits = years < 10 ? 1 : 0;
    return `약 ${years.toLocaleString("ko-KR", { maximumFractionDigits: digits })}년`;
  }

  function sampleFirstWinRound(random = Math.random) {
    const raw = random();
    const uniform = Math.min(Math.max(raw, 0), 1 - Number.EPSILON);
    return Math.floor(Math.log1p(-uniform) / Math.log1p(-WIN_PROBABILITY)) + 1;
  }

  function percentile(sortedValues, ratio) {
    const index = Math.round((sortedValues.length - 1) * ratio);
    return sortedValues[index];
  }

  function createStatistics(firstDrawDate, today) {
    const rounds = Array.from({ length: TRIAL_COUNT }, () => sampleFirstWinRound());
    const sortedRounds = [...rounds].sort((left, right) => left - right);
    const initialDelay = daysFromCivil(firstDrawDate) - daysFromCivil(today);
    const buckets = DISTRIBUTION_BUCKETS.map((bucket) => ({ ...bucket, count: 0 }));

    rounds.forEach((round) => {
      const elapsedYears = (initialDelay + (round - 1) * 7) / DAYS_PER_YEAR;
      const bucket = buckets.find((candidate) => elapsedYears >= candidate.min && elapsedYears < candidate.max);
      bucket.count += 1;
    });

    return {
      mean: rounds.reduce((sum, round) => sum + round, 0) / rounds.length,
      median: percentile(sortedRounds, 0.5),
      p10: percentile(sortedRounds, 0.1),
      p90: percentile(sortedRounds, 0.9),
      initialDelay,
      buckets,
    };
  }

  function yearsForRound(round, initialDelay) {
    return (initialDelay + (round - 1) * 7) / DAYS_PER_YEAR;
  }

  function renderStatistics(statistics) {
    const cards = [
      { label: "표본 평균", rounds: statistics.mean, detail: "10,000회 결과" },
      { label: "중앙값", rounds: statistics.median, detail: "가운데 결과" },
      { label: "빠른 10%", rounds: statistics.p10, detail: "10백분위" },
      { label: "90% 이내", rounds: statistics.p90, detail: "90백분위" },
      { label: "이론상 평균", rounds: TOTAL_COMBINATIONS, detail: "확률 계산값", theory: true },
    ];

    elements.statCards.innerHTML = cards
      .map(({ label, rounds, detail, theory }) => {
        const years = yearsForRound(rounds, statistics.initialDelay);
        return `<article class="stat-card${theory ? " theory" : ""}">
          <p>${label}</p>
          <strong>${formatYears(years * DAYS_PER_YEAR).replace("약 ", "")}</strong>
          <small>${formatNumber(rounds)}회차 · ${detail}</small>
        </article>`;
      })
      .join("");

    const largestBucket = Math.max(...statistics.buckets.map((bucket) => bucket.count), 1);
    elements.distributionBars.innerHTML = statistics.buckets
      .map((bucket) => {
        const width = (bucket.count / largestBucket) * 100;
        return `<div class="bar-row">
          <span class="bar-label">${bucket.label}</span>
          <div class="bar-track"><div class="bar-fill" style="width: ${width}%"></div></div>
          <span class="bar-value">${formatNumber(bucket.count)}회</span>
        </div>`;
      })
      .join("");
    elements.distributionTotal.textContent = `합계 ${formatNumber(TRIAL_COUNT)}회`;
  }

  function runSimulation({ shouldScroll = true } = {}) {
    if (selected.size !== 6) {
      setStatus("시뮬레이션을 시작하려면 숫자 6개를 선택해 주세요.");
      return;
    }

    elements.runButton.disabled = true;
    elements.runButton.textContent = "10,000회 미래를 계산하는 중…";
    setStatus("확률 모델로 첫 당첨 시점과 10,000회 통계를 계산했습니다.", "success");

    // Let the updated button label paint before the short calculation begins.
    window.requestAnimationFrame(() => {
      const today = getKoreanToday();
      const firstDrawDate = getFirstDrawDate(today);
      const firstWinRound = sampleFirstWinRound();
      const winningDate = addDays(firstDrawDate, (firstWinRound - 1) * 7);
      const elapsedDays = daysFromCivil(winningDate) - daysFromCivil(today);
      const numbers = [...selected].sort((left, right) => left - right);
      const statistics = createStatistics(firstDrawDate, today);

      elements.winningDate.textContent = formatCivilDate(winningDate);
      elements.elapsedPeriod.textContent = `지금부터 ${formatYears(elapsedDays)} 후의 추첨`;
      elements.winningRound.textContent = formatNumber(firstWinRound);
      elements.resultNumbers.innerHTML = numbers.map(renderBall).join("");
      renderStatistics(statistics);
      elements.results.hidden = false;
      elements.runButton.innerHTML = '첫 1등 시점 시뮬레이션하기 <span aria-hidden="true">→</span>';
      elements.runButton.disabled = false;

      if (shouldScroll) {
        elements.results.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }

  function updateScheduleNote() {
    const today = getKoreanToday();
    const firstDrawDate = getFirstDrawDate(today);
    elements.drawSchedule.textContent = `첫 추첨일: ${formatCivilDate(firstDrawDate)} (토요일)`;
  }

  elements.resetButton.addEventListener("click", resetSelection);
  elements.runButton.addEventListener("click", () => runSimulation());
  elements.rerunButton.addEventListener("click", () => runSimulation({ shouldScroll: false }));

  renderNumberGrid();
  renderSelection();
  updateScheduleNote();
})();
