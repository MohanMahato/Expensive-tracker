/* =============================================
   WealthTrack — Daily Expense Tracker
   script.js — Core Application Logic
   Features: LocalStorage, Chart, Sounds, CRUD
   ============================================= */

/* ------------------------------------------------
   1. GLOBAL STATE
   ------------------------------------------------ */

// Load transactions from localStorage, or start with empty array
let transactions = JSON.parse(localStorage.getItem('wealthtrack_txns')) || [];

// Currently selected type: 'income' or 'expense'
let selectedType = 'income';

/* ------------------------------------------------
   2. SOUND ENGINE (Web Audio API — no libraries)
   ------------------------------------------------ */

/**
 * Creates a short beep/click using the Web Audio API.
 * @param {string} type - 'add' | 'delete' | 'clear'
 */
function playSound(type) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'add') {
      // Satisfying two-tone "ding" for adding income or expense
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(780, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.35);

    } else if (type === 'delete') {
      // Short descending tone for delete
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(400, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.2);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.25);

    } else if (type === 'clear') {
      // Low thud for clear all
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.3);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.35);
    }

  } catch (e) {
    // If browser doesn't support AudioContext, silently skip
    console.warn('Audio not supported:', e);
  }
}

/* ------------------------------------------------
   3. TYPE SELECTION (Income / Expense toggle)
   ------------------------------------------------ */

/**
 * Updates which type is active (income or expense).
 * Called by onclick on toggle buttons in HTML.
 * @param {string} type - 'income' | 'expense'
 */
function selectType(type) {
  selectedType = type;

  // Update button active classes
  document.getElementById('btnIncome').classList.toggle('active', type === 'income');
  document.getElementById('btnExpense').classList.toggle('active', type === 'expense');
}

/* ------------------------------------------------
   4. ADD TRANSACTION
   ------------------------------------------------ */

/**
 * Reads form inputs, validates, creates transaction object,
 * saves to localStorage, and refreshes the UI.
 */
function addTransaction() {
  const descInput   = document.getElementById('desc');
  const amountInput = document.getElementById('amount');

  const desc   = descInput.value.trim();
  const amount = parseFloat(amountInput.value);

  // --- Validation ---
  if (!desc) {
    shake(descInput);
    descInput.focus();
    return;
  }
  if (!amount || amount <= 0) {
    shake(amountInput);
    amountInput.focus();
    return;
  }

  // --- Build transaction object ---
  const txn = {
    id:     Date.now(),            // unique ID using timestamp
    desc:   desc,
    amount: amount,
    type:   selectedType,          // 'income' or 'expense'
    date:   new Date().toLocaleDateString('en-IN', {
              day: '2-digit', month: 'short', year: 'numeric',
              hour: '2-digit', minute: '2-digit'
            })
  };

  // --- Save to array and localStorage ---
  transactions.unshift(txn);       // add at beginning (newest first)
  saveToStorage();

  // --- Play sound ---
  playSound('add');

  // --- Clear inputs ---
  descInput.value   = '';
  amountInput.value = '';

  // --- Refresh UI ---
  renderAll();
}

/* ------------------------------------------------
   5. DELETE TRANSACTION
   ------------------------------------------------ */

/**
 * Removes a transaction by its ID.
 * @param {number} id - Transaction ID (timestamp)
 */
function deleteTransaction(id) {
  transactions = transactions.filter(t => t.id !== id);
  saveToStorage();
  playSound('delete');
  renderAll();
}

/* ------------------------------------------------
   6. CLEAR ALL
   ------------------------------------------------ */

/**
 * Clears every transaction after user confirmation.
 */
function clearAll() {
  if (transactions.length === 0) return;

  const confirmed = confirm('Are you sure you want to delete all transactions?');
  if (!confirmed) return;

  transactions = [];
  saveToStorage();
  playSound('clear');
  renderAll();
}

/* ------------------------------------------------
   7. LOCAL STORAGE
   ------------------------------------------------ */

/**
 * Saves the transactions array to localStorage as JSON string.
 */
function saveToStorage() {
  localStorage.setItem('wealthtrack_txns', JSON.stringify(transactions));
}

/* ------------------------------------------------
   8. CALCULATE TOTALS
   ------------------------------------------------ */

/**
 * Computes total income, total expense, and balance.
 * @returns {{ income: number, expense: number, balance: number }}
 */
function getTotals() {
  let income  = 0;
  let expense = 0;

  transactions.forEach(t => {
    if (t.type === 'income')  income  += t.amount;
    if (t.type === 'expense') expense += t.amount;
  });

  return { income, expense, balance: income - expense };
}

/* ------------------------------------------------
   9. FORMAT CURRENCY
   ------------------------------------------------ */

/**
 * Formats a number into Indian Rupee string.
 * e.g. 1500 → "₹1,500.00"
 * @param {number} n
 * @returns {string}
 */
function formatRupee(n) {
  return '₹' + Math.abs(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/* ------------------------------------------------
   10. RENDER SUMMARY CARDS
   ------------------------------------------------ */

/**
 * Updates the three summary cards with latest totals.
 */
function renderSummary() {
  const { income, expense, balance } = getTotals();

  document.getElementById('totalIncome').textContent  = formatRupee(income);
  document.getElementById('totalExpense').textContent = formatRupee(expense);

  const balEl = document.getElementById('balance');
  balEl.textContent = formatRupee(balance);

  // Color balance red if negative
  balEl.style.color = balance < 0 ? 'var(--expense-color)' : 'var(--gold-light)';
}

/* ------------------------------------------------
   11. RENDER TRANSACTION LIST
   ------------------------------------------------ */

/**
 * Rebuilds the transaction list DOM from the transactions array.
 */
function renderList() {
  const container = document.getElementById('transactionList');
  container.innerHTML = ''; // clear old list

  if (transactions.length === 0) {
    container.innerHTML = '<p class="empty-msg">No transactions yet. Add one above!</p>';
    return;
  }

  // Build each transaction item
  transactions.forEach(t => {
    const item = document.createElement('div');
    item.className = 'transaction-item';

    const icon = t.type === 'income' ? '▲' : '▼';
    const sign = t.type === 'income' ? '+' : '−';

    item.innerHTML = `
      <div class="txn-left">
        <div class="txn-icon ${t.type}">${icon}</div>
        <div>
          <div class="txn-desc">${escapeHTML(t.desc)}</div>
          <div class="txn-date">${t.date}</div>
        </div>
      </div>
      <div class="txn-right">
        <div class="txn-amount ${t.type}">${sign} ${formatRupee(t.amount)}</div>
        <button class="delete-btn" onclick="deleteTransaction(${t.id})" title="Delete">✕</button>
      </div>
    `;

    container.appendChild(item);
  });
}

/* ------------------------------------------------
   12. CANVAS BAR CHART (No external library)
   ------------------------------------------------ */

/**
 * Draws a simple animated bar chart on the <canvas> element.
 * Shows Income bar vs Expense bar side by side.
 */
function renderChart() {
  const canvas  = document.getElementById('barChart');
  const ctx     = canvas.getContext('2d');
  const { income, expense } = getTotals();

  const W = canvas.width;
  const H = canvas.height;

  // Clear canvas
  ctx.clearRect(0, 0, W, H);

  const maxVal   = Math.max(income, expense, 1); // avoid division by zero
  const barW     = 70;
  const gap      = 30;
  const totalBarsW = barW * 2 + gap;
  const startX   = (W - totalBarsW) / 2;
  const bottomY  = H - 30;   // leave space for labels
  const maxBarH  = H - 60;   // max bar height

  const incomeH  = (income  / maxVal) * maxBarH;
  const expenseH = (expense / maxVal) * maxBarH;

  // ---- Helper: draw rounded-top rectangle ----
  function roundedBar(x, y, w, h, r, color) {
    if (h <= 0) return;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  // ---- Income bar ----
  const incomeGrad = ctx.createLinearGradient(0, bottomY - incomeH, 0, bottomY);
  incomeGrad.addColorStop(0, '#27c98f');
  incomeGrad.addColorStop(1, 'rgba(39,201,143,0.3)');
  roundedBar(startX, bottomY - incomeH, barW, incomeH, 8, incomeGrad);

  // ---- Expense bar ----
  const expenseGrad = ctx.createLinearGradient(0, bottomY - expenseH, 0, bottomY);
  expenseGrad.addColorStop(0, '#e05c5c');
  expenseGrad.addColorStop(1, 'rgba(224,92,92,0.3)');
  roundedBar(startX + barW + gap, bottomY - expenseH, barW, expenseH, 8, expenseGrad);

  // ---- Baseline ----
  ctx.beginPath();
  ctx.moveTo(startX - 10, bottomY);
  ctx.lineTo(startX + totalBarsW + 10, bottomY);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // ---- Labels below bars ----
  ctx.font = '600 11px DM Sans, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#27c98f';
  ctx.fillText('INCOME', startX + barW / 2, bottomY + 18);

  ctx.fillStyle = '#e05c5c';
  ctx.fillText('EXPENSE', startX + barW + gap + barW / 2, bottomY + 18);

  // ---- Value labels on top of bars ----
  ctx.font = '500 10px DM Sans, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';

  if (income > 0) {
    ctx.fillText(formatRupee(income), startX + barW / 2, bottomY - incomeH - 7);
  }
  if (expense > 0) {
    ctx.fillText(formatRupee(expense), startX + barW + gap + barW / 2, bottomY - expenseH - 7);
  }

  // ---- "Zero" placeholder bars (ghost) when value is 0 ----
  if (income === 0) {
    ctx.fillStyle = 'rgba(39,201,143,0.08)';
    roundedBar(startX, bottomY - 6, barW, 6, 4, 'rgba(39,201,143,0.12)');
  }
  if (expense === 0) {
    roundedBar(startX + barW + gap, bottomY - 6, barW, 6, 4, 'rgba(224,92,92,0.12)');
  }
}

/* ------------------------------------------------
   13. SHAKE ANIMATION (Validation feedback)
   ------------------------------------------------ */

/**
 * Briefly shakes an input to signal invalid input.
 * @param {HTMLElement} el
 */
function shake(el) {
  el.style.transition = 'transform 0.07s ease';
  let count = 0;
  const interval = setInterval(() => {
    el.style.transform = count % 2 === 0 ? 'translateX(6px)' : 'translateX(-6px)';
    count++;
    if (count > 5) {
      clearInterval(interval);
      el.style.transform = 'none';
    }
  }, 60);
}

/* ------------------------------------------------
   14. ESCAPE HTML (Security: prevent XSS)
   ------------------------------------------------ */

/**
 * Escapes user-entered text to prevent script injection.
 * @param {string} str
 * @returns {string}
 */
function escapeHTML(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ------------------------------------------------
   15. LIVE DATE IN HEADER
   ------------------------------------------------ */

/**
 * Displays today's date and time in the header.
 * Updates every minute.
 */
function updateHeaderDate() {
  const el = document.getElementById('headerDate');
  const now = new Date();
  el.innerHTML = now.toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }) + '<br>' + now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

/* ------------------------------------------------
   16. RENDER ALL — Master refresh function
   ------------------------------------------------ */

/**
 * Calls all render functions. Use after any data change.
 */
function renderAll() {
  renderSummary();
  renderList();
  renderChart();
}

/* ------------------------------------------------
   17. ENTER KEY SHORTCUT
   ------------------------------------------------ */

// Allow pressing Enter on amount field to submit
document.getElementById('amount').addEventListener('keydown', function (e) {
  if (e.key === 'Enter') addTransaction();
});
document.getElementById('desc').addEventListener('keydown', function (e) {
  if (e.key === 'Enter') addTransaction();
});

/* ------------------------------------------------
   18. INIT — Run on page load
   ------------------------------------------------ */

// Set live date
updateHeaderDate();
setInterval(updateHeaderDate, 60000); // refresh every minute

// Initial render with any saved data
renderAll();

/* ------------------------------------------------
   19. MOBILE BOTTOM NAV — Smooth scroll to section
   ------------------------------------------------ */

/**
 * Scrolls to the relevant section when mobile nav tab is tapped.
 * Also updates which nav button looks "active".
 * @param {string} section - 'dashboard' | 'add' | 'history' | 'chart'
 */
function mobileNav(section) {
  // Update active tab
  ['navDashboard','navAdd','navHistory','navChart'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('active');
  });

  const targets = {
    dashboard : document.querySelector('.summary-grid'),
    add       : document.querySelector('.form-panel'),
    history   : document.querySelector('.history-panel'),
    chart     : document.querySelector('.chart-panel'),
  };

  const navIds = {
    dashboard : 'navDashboard',
    add       : 'navAdd',
    history   : 'navHistory',
    chart     : 'navChart',
  };

  // Activate the tapped button
  const activeBtn = document.getElementById(navIds[section]);
  if (activeBtn) activeBtn.classList.add('active');

  // Scroll to the section
  const target = targets[section];
  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

/* ============================================
   END OF script.js
   ============================================ */
