"use strict";

const assert = require("node:assert/strict");

class FakeClassList {
  toggle() {}
}

class FakeElement {
  constructor() {
    this.children = [];
    this.listeners = {};
    this.classList = new FakeClassList();
    this.hidden = false;
    this.disabled = false;
    this.textContent = "";
    this.innerHTML = "";
  }

  addEventListener(type, listener) {
    this.listeners[type] = listener;
  }

  append(child) {
    this.children.push(child);
  }

  replaceChildren(...children) {
    this.children = children;
  }

  setAttribute() {}

  scrollIntoView() {}

  click() {
    this.listeners.click?.();
  }
}

const elements = new Map();
global.document = {
  querySelector(selector) {
    if (!elements.has(selector)) elements.set(selector, new FakeElement());
    return elements.get(selector);
  },
  createElement() {
    return new FakeElement();
  },
};
global.window = {
  requestAnimationFrame(callback) {
    callback();
  },
};

const realRandom = Math.random;
let randomCalls = 0;
Math.random = () => (randomCalls++ === 0 ? 1 - Number.EPSILON : 0);

try {
  require("./app.js");

  const numberGrid = elements.get("#numberGrid");
  const runButton = elements.get("#runButton");
  const results = elements.get("#results");

  assert.equal(numberGrid.children.length, 45, "1–45 번호판을 만들어야 합니다.");
  assert.equal(runButton.disabled, true, "숫자 6개 전에는 실행할 수 없어야 합니다.");

  numberGrid.children.slice(0, 6).forEach((button) => button.click());
  assert.equal(elements.get("#selectionCount").textContent, "6");
  assert.equal(runButton.disabled, false, "숫자 6개 선택 후 실행할 수 있어야 합니다.");
  numberGrid.children[6].click();
  assert.equal(elements.get("#selectionCount").textContent, "6", "일곱 번째 번호는 선택되지 않아야 합니다.");

  runButton.click();

  assert.equal(results.hidden, false, "시뮬레이션 후 결과를 표시해야 합니다.");
  assert.match(elements.get("#winningRound").textContent, /,/, "먼 미래 회차도 표기해야 합니다.");
  assert.match(elements.get("#winningDate").textContent, /년/, "Date 범위를 넘는 미래 날짜도 표시해야 합니다.");
  assert.equal(elements.get("#distributionTotal").textContent, "합계 10,000회");
  assert.equal((elements.get("#distributionBars").innerHTML.match(/bar-row/g) || []).length, 5);

  elements.get("#rerunButton").click();
  assert.equal(elements.get("#winningRound").textContent, "1", "재실행은 새 표본 결과를 보여야 합니다.");

  elements.get("#resetButton").click();
  assert.equal(elements.get("#selectionCount").textContent, "0", "초기화는 선택을 모두 지워야 합니다.");
  assert.equal(results.hidden, true, "초기화는 이전 결과를 숨겨야 합니다.");

  console.log("앱 연기(smoke) 테스트 통과");
} finally {
  Math.random = realRandom;
}
