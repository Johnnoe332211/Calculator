const display = document.getElementById('display');
const buttons = document.querySelectorAll('.btn');
const historyList = document.getElementById('historyList');
const historyEmpty = document.getElementById('historyEmpty');
const clearHistoryButton = document.getElementById('clearHistory');
const themeToggle = document.getElementById('themeToggle');
const historyStorageKey = 'calcHistory';
const themeStorageKey = 'calcTheme';
const maxHistoryEntries = 20;

let currentValue = '0';
let storedValue = null;
let operator = null;
let waitingForOperand = false;
let hasError = false;
let history = loadHistory();

function loadTheme() {
  try {
    return localStorage.getItem(themeStorageKey) === 'light' ? 'light' : 'dark';
  } catch (error) {
    console.warn('Could not load the calculator theme from local storage.', error);
    return 'dark';
  }
}

function applyTheme(theme) {
  const isLight = theme === 'light';
  document.body.dataset.theme = isLight ? 'light' : 'dark';
  themeToggle.textContent = `Switch to ${isLight ? 'dark' : 'light'} mode`;
  themeToggle.setAttribute('aria-pressed', String(isLight));
}

function toggleTheme() {
  const nextTheme = document.body.dataset.theme === 'light' ? 'dark' : 'light';
  applyTheme(nextTheme);

  try {
    localStorage.setItem(themeStorageKey, nextTheme);
  } catch (error) {
    console.warn('Could not save the calculator theme to local storage.', error);
  }
}

function loadHistory() {
  try {
    const savedHistory = JSON.parse(localStorage.getItem(historyStorageKey) || '[]');
    if (!Array.isArray(savedHistory)) {
      return [];
    }

    return savedHistory
      .filter((item) =>
        item &&
        typeof item.expression === 'string' &&
        typeof item.result === 'string'
      )
      .slice(-maxHistoryEntries);
  } catch (error) {
    console.warn('Could not load calculator history from local storage.', error);
    return [];
  }
}

function saveHistory() {
  try {
    localStorage.setItem(historyStorageKey, JSON.stringify(history));
  } catch (error) {
    console.warn('Could not save calculator history to local storage.', error);
  }
}

function renderHistory() {
  historyList.replaceChildren();
  historyEmpty.hidden = history.length > 0;

  history.slice().reverse().forEach(({ expression, result }) => {
    const item = document.createElement('li');
    const restoreButton = document.createElement('button');
    const expressionLabel = document.createElement('span');
    const resultLabel = document.createElement('strong');

    restoreButton.className = 'history-entry';
    restoreButton.type = 'button';
    restoreButton.setAttribute('aria-label', `Use result ${result} from ${expression}`);
    expressionLabel.textContent = expression;
    resultLabel.textContent = result;
    restoreButton.append(expressionLabel, resultLabel);
    restoreButton.addEventListener('click', () => restoreHistoryResult(result));
    item.appendChild(restoreButton);
    historyList.appendChild(item);
  });
}

function addToHistory(expression, result) {
  history.push({ expression, result });
  history = history.slice(-maxHistoryEntries);
  saveHistory();
  renderHistory();
}

function clearHistory() {
  history = [];
  saveHistory();
  renderHistory();
}

function restoreHistoryResult(result) {
  currentValue = result;
  storedValue = null;
  operator = null;
  waitingForOperand = true;
  hasError = false;
  updateDisplay();
}

function formatOperator(value) {
  return { '*': '×', '/': '÷', '-': '−', '+': '+' }[value];
}

function updateDisplay() {
  display.textContent = currentValue;
}

function clearAll() {
  currentValue = '0';
  storedValue = null;
  operator = null;
  waitingForOperand = false;
  hasError = false;
  updateDisplay();
}

function enterDigit(digit) {
  if (hasError) {
    clearAll();
  }

  if (waitingForOperand) {
    currentValue = digit;
    waitingForOperand = false;
  } else if (currentValue === '0') {
    currentValue = digit;
  } else {
    currentValue += digit;
  }

  updateDisplay();
}

function enterDecimal() {
  if (hasError) {
    clearAll();
  }

  if (waitingForOperand) {
    currentValue = '0.';
    waitingForOperand = false;
  } else if (!currentValue.includes('.')) {
    currentValue += '.';
  }

  updateDisplay();
}

function calculate(firstValue, secondValue, selectedOperator) {
  const first = Number(firstValue);
  const second = Number(secondValue);
  let result;

  switch (selectedOperator) {
    case '+':
      result = first + second;
      break;
    case '-':
      result = first - second;
      break;
    case '*':
      result = first * second;
      break;
    case '/':
      if (second === 0) {
        return 'Error';
      }
      result = first / second;
      break;
    default:
      return secondValue;
  }

  if (!Number.isFinite(result)) {
    return 'Error';
  }

  return String(Number(result.toPrecision(12)));
}

function handleOperator(nextOperator) {
  if (hasError) {
    return;
  }

  if (operator && storedValue !== null && !waitingForOperand) {
    currentValue = calculate(storedValue, currentValue, operator);
    updateDisplay();

    if (currentValue === 'Error') {
      hasError = true;
      storedValue = null;
      operator = null;
      waitingForOperand = true;
      return;
    }

    storedValue = currentValue;
  } else if (storedValue === null) {
    storedValue = currentValue;
  }

  operator = nextOperator;
  waitingForOperand = true;
}

function handleEquals() {
  if (!operator || storedValue === null || waitingForOperand || hasError) {
    return;
  }

  const expression = `${storedValue} ${formatOperator(operator)} ${currentValue}`;
  currentValue = calculate(storedValue, currentValue, operator);
  hasError = currentValue === 'Error';
  storedValue = null;
  operator = null;
  waitingForOperand = true;
  updateDisplay();

  if (!hasError) {
    addToHistory(expression, currentValue);
  }
}

function handleBackspace() {
  if (hasError) {
    clearAll();
    return;
  }

  if (waitingForOperand) {
    return;
  }

  currentValue = currentValue.slice(0, -1);
  if (currentValue === '' || currentValue === '-') {
    currentValue = '0';
  }
  updateDisplay();
}

function handleInput(value) {
  if (/^\d$/.test(value)) {
    enterDigit(value);
  } else if (value === '.') {
    enterDecimal();
  } else if (value === 'C') {
    clearAll();
  } else if (value === '=') {
    handleEquals();
  } else if (['+', '-', '*', '/'].includes(value)) {
    handleOperator(value);
  }
}

buttons.forEach((button) => {
  button.addEventListener('click', () => handleInput(button.dataset.value));
});

document.addEventListener('keydown', (event) => {
  const key = event.key;

  if (event.target?.closest('button') && (key === 'Enter' || key === ' ')) {
    return;
  }

  const value = key === 'Enter' ? '=' : key === 'Escape' ? 'C' : key;

  if (/^\d$/.test(value) || ['.', '+', '-', '*', '/', '=', 'C'].includes(value)) {
    event.preventDefault();
    handleInput(value);
  } else if (key === 'Backspace') {
    event.preventDefault();
    handleBackspace();
  }
});

clearHistoryButton.addEventListener('click', clearHistory);
themeToggle.addEventListener('click', toggleTheme);
applyTheme(loadTheme());
renderHistory();