const BASE_URL = "https://stock-market-api-k9vl.onrender.com/api";

const stocks = ["AAPL", "MSFT", "GOOGL", "AMZN", "PYPL", "TSLA", "JPM", "NVDA", "NFLX", "DIS"];

let currentSymbol = "AAPL";
let currentRange = "1y";
let chartInstance = null;

// Cache all data (fetch once)
let allStats = null;
let allProfile = null;
let allChartData = null;

async function fetchAllData() {
  try {
    // Stats - one call for all
    const statsRes = await fetch(`${BASE_URL}/stocksstatsdata`);
    if (statsRes.ok) {
      const raw = await statsRes.json();
      allStats = raw.stocksStatsData?.[0] || {};
    }

    // Profile - one call for all
    const profileRes = await fetch(`${BASE_URL}/profiledata`);
    if (profileRes.ok) {
      const raw = await profileRes.json();
      allProfile = raw.stocksProfileData?.[0] || {};
    }

    // Chart data - one call gets everything
    const chartRes = await fetch(`${BASE_URL}/stocksdata`);
    if (chartRes.ok) {
      const raw = await chartRes.json();
      allChartData = raw.stocksData?.[0] || {};
    }
  } catch (err) {
    console.warn("Some API calls failed", err);
  }
}

function getStatsFor(symbol) {
  const stockData = allStats?.[symbol] || {};
  return {
    bookValue: Number(stockData.bookValue) || 0,
    profit: Number(stockData.profit) || 0
  };
}

function getProfileFor(symbol) {
  const stockData = allProfile?.[symbol] || {};
  return {
    summary: stockData.summary || "No summary available.",
    // If you later get peak/low - add here
  };
}

function getChartDataFor(symbol, range) {
  const stockRanges = allChartData?.[symbol] || {};
  const period = stockRanges[range] || {};
  const values = period.value || [];
  const timestamps = period.timeStamp || [];

  const data = [];
  for (let i = 0; i < values.length; i++) {
    const ts = timestamps[i];
    const date = ts ? new Date(ts * 1000).toISOString().split('T')[0] : `Day ${i+1}`;
    data.push({ date, price: Number(values[i]) || 0 });
  }
  return data;
}

function fallbackChartData(symbol, range) {
  const daysMap = { "1mo": 30, "3mo": 90, "1y": 365, "5y": 1825 };
  const days = daysMap[range] || 365;
  let price = symbol === "AAPL" ? 220 : 150;
  const arr = [];
  for (let i = days - 1; i >= 0; i--) {
    price += (Math.random() - 0.5) * 4;
    const date = new Date(Date.now() - i * 86400000).toISOString().split('T')[0];
    arr.push({ date, price: parseFloat(price.toFixed(2)) });
  }
  return arr;
}

// ──────────────────────────────────────────────

async function loadStockList() {
  const container = document.getElementById("stockList");
  container.innerHTML = "";

  stocks.forEach(symbol => {
    const { bookValue, profit } = getStatsFor(symbol);
    const profitClass = profit >= 0 ? "profit-positive" : "profit-negative";

    const item = document.createElement("div");
    item.className = "stock-item";
    if (symbol === currentSymbol) item.classList.add("active");

    item.innerHTML = `
      <div class="left">
        <div style="width:36px;height:36px;background:#222;border-radius:8px;display:flex;align-items:center;justify-content:center;font-weight:bold;">
          ${symbol[0]}
        </div>
        <div>
          <div class="ticker">${symbol}</div>
        </div>
      </div>
      <div style="text-align:right;">
        <div style="color:#10b981;font-weight:500;">$${bookValue.toFixed(2)}</div>
        <div class="${profitClass}">${profit.toFixed(1)}%</div>
      </div>
    `;

    item.onclick = () => selectStock(symbol);
    container.appendChild(item);
  });
}

async function loadChart(symbol, range) {
  currentSymbol = symbol;
  currentRange = range;

  document.getElementById("symbol").textContent = symbol;

  let data = getChartDataFor(symbol, range);
  if (data.length === 0) {
    data = fallbackChartData(symbol, range);
  }

  const labels = data.map(d => d.date);
  const prices = data.map(d => d.price);

  document.getElementById("livePrice").textContent = "$" + prices[prices.length - 1].toFixed(2);

  const ctx = document.getElementById("priceChart").getContext("2d");

  if (chartInstance) chartInstance.destroy();

  chartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [{
        label: `${symbol} Price`,
        data: prices,
        borderColor: "#10b981",
        borderWidth: 2.5,
        tension: 0.3,
        pointRadius: 0,
        pointHoverRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#1e1e20",
          titleColor: "#aaa",
          bodyColor: "#fff",
          callbacks: { label: ctx => "$" + ctx.parsed.y.toFixed(2) }
        }
      },
      scales: {
        x: { grid: { color: "#222" }, ticks: { color: "#888" } },
        y: { grid: { color: "#222" }, ticks: { color: "#888", callback: v => "$" + v } }
      }
    }
  });
}

function loadDetails(symbol) {
  const { bookValue, profit } = getStatsFor(symbol);
  const { summary } = getProfileFor(symbol);

  const profitClass = profit >= 0 ? "#10b981" : "#ef4444";

  document.getElementById("details").innerHTML = `
    <div class="details-grid">
      <div class="card">
        <small>BOOK VALUE</small>
        <div class="big" style="color:#10b981;">$${bookValue.toFixed(2)}</div>
      </div>
      <div class="card">
        <small>PROFIT</small>
        <div class="big" style="color:${profitClass};">${profit.toFixed(1)}%</div>
      </div>
    </div>

    <div class="summary">
      <small style="display:block;margin-bottom:10px;letter-spacing:0.5px;">COMPANY SUMMARY</small>
      <p>${summary}</p>
    </div>

    <div class="price-range">
      <div><strong>Peak:</strong> — (not available in current API)</div>
      <div><strong>Low:</strong> — (not available in current API)</div>
    </div>
  `;
}

async function selectStock(symbol) {
  await loadChart(symbol, currentRange);
  loadDetails(symbol);
  loadStockList(); // refresh active class
}

function changeRange(btn) {
  document.querySelectorAll(".range-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  loadChart(currentSymbol, btn.dataset.range);
}

// ──────────────────────────────────────────────

window.addEventListener("load", async () => {
  await fetchAllData();           // Get everything once
  await loadStockList();
  await loadChart("AAPL", "1y");
  loadDetails("AAPL");

  document.querySelectorAll(".range-btn").forEach(btn => {
    btn.addEventListener("click", () => changeRange(btn));
  });
});