"use strict";

const { months, markets, fiveYear, sources, methodology, updated, attribution, licenseUrl } = window.MARKET_ATLAS;
const last = months.length - 1;
// The snapshot keeps one extra closing value for the first month's return.
const previous = 1;
const allMarkets = markets.concat(fiveYear.additionalMarkets);
const fiveYearPeriod = { start: months.indexOf(fiveYear.start), month: months.indexOf(fiveYear.end) };
const state = { view: "fiveYear", start: Math.max(0, last - 60), month: last, region: "all", selected: null, timer: null };
const nodes = new Map();
const byId = (id) => document.getElementById(id);
const text = (id, value) => { byId(id).textContent = value; };
const change = (start, end) => 100 * (end / start - 1);
const sign = (value) => value > 0 ? "positive" : value < 0 ? "negative" : "";
const number = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const compactMonth = (month) => month.replace("-", ".");
const monthLabel = (month) => {
  const [year, monthNumber] = month.split("-");
  return `${year} 年 ${Number(monthNumber)} 月`;
};
const formatter = (value) => {
  if (value === null) return "—";
  if (Math.abs(value) < 0.005) return "0.00%";
  return `${value > 0 ? "+" : "−"}${Math.abs(value).toFixed(2)}%`;
};

const chart = byId("chart");
const race = byId("race");
const slider = byId("scrub");
const playback = byId("playback");
const spark = byId("sparkline");
const detail = byId("detail-title").closest(".detail");
const periodButtons = [...document.querySelectorAll("[data-months]")];
const viewButtons = [...document.querySelectorAll("[data-view]")];
const monthlyColumns = [...document.querySelectorAll("[data-monthly-column]")];
const region = byId("region");

function setChange(id, value) {
  const element = byId(id);
  element.textContent = formatter(value);
  element.classList.toggle("positive", value > 0);
  element.classList.toggle("negative", value < 0);
}

function visibleMarkets() {
  const pool = state.view === "monthly" ? markets : allMarkets;
  return pool.filter((market) => state.region === "all" || market.region === state.region);
}

function readMarket(market, start, month) {
  if (!market.closes) return { ...market };
  const currentIndex = month + previous;
  const baseline = market.closes[start + previous];
  const close = market.closes[currentIndex];
  const prior = market.closes[currentIndex - 1];
  return { ...market, baseline, close, total: change(baseline, close), monthly: prior ? change(prior, close) : null };
}

function rankedMarkets({ start, month }) {
  const rows = visibleMarkets().map((market) => readMarket(market, start, month)).sort((a, b) => b.total - a.total);
  rows.forEach((market, index) => {
    const prior = rows[index - 1];
    market.rank = prior?.total === market.total ? prior.rank : index + 1;
  });
  return rows;
}

function buildRows() {
  for (const market of allMarkets) {
    const row = document.createElement("li");
    row.innerHTML = `
      <button type="button" class="row-button" aria-pressed="false">
        <span class="row-label">
          <span class="rank-number"></span>
          <span class="market-flag" aria-hidden="true"></span>
          <span class="market-label"><strong></strong><small></small></span>
        </span>
        <span class="bar-track" aria-hidden="true"><span class="bar"></span></span>
        <span class="row-value"></span>
      </button>`;
    const button = row.querySelector("button");
    const rank = row.querySelector(".rank-number");
    const bar = row.querySelector(".bar");
    const value = row.querySelector(".row-value");
    const flag = row.querySelector(".market-flag");
    flag.textContent = market.flag;
    flag.classList.toggle("market-code-icon", /^[A-Z]{2}$/.test(market.flag));
    row.querySelector("strong").textContent = market.name;
    row.querySelector("small").textContent = market.code;
    button.addEventListener("click", () => {
      state.selected = market.code;
      render();
      text("announcement", `已显示${market.name}市场详情。`);
      if (window.matchMedia("(max-width: 820px)").matches && !state.timer) {
        detail.scrollIntoView({ block: "nearest" });
      }
    });
    nodes.set(market.code, { row, button, rank, bar, value });
    race.append(row);
  }
}

function axisScale(rows) {
  const lower = Math.min(0, ...rows.map(({ total }) => total));
  const upper = Math.max(10, ...rows.map(({ total }) => total));
  const intervals = chart.clientWidth < 320 ? 3 : chart.clientWidth < 440 ? 4 : 5;
  const targetStep = (upper - lower) / intervals;
  const magnitude = 10 ** Math.floor(Math.log10(targetStep));
  const step = [1, 2, 2.5, 5, 7.5, 10].map((factor) => factor * magnitude).find((size) => size >= targetStep);
  const minimum = Math.floor(lower / step) * step;
  const maximum = Math.ceil(upper / step) * step;
  const position = (value) => 100 * (value - minimum) / (maximum - minimum);
  const ticks = Array.from({ length: Math.round((maximum - minimum) / step) + 1 }, (_, index) => minimum + index * step);
  const axis = byId("axis");
  const grid = byId("grid");
  axis.replaceChildren();
  grid.replaceChildren();
  for (const tick of ticks) {
    const label = document.createElement("span");
    const line = document.createElement("span");
    const left = `${position(tick)}%`;
    label.style.left = line.style.left = left;
    label.textContent = `${Number(tick.toFixed(2))}%`;
    if (tick === 0) line.className = "zero";
    axis.append(label);
    grid.append(line);
  }
  return position;
}

function renderChart(rows, selected) {
  const position = axisScale(rows);
  const zero = position(0);
  const active = document.activeElement;
  const keepFocus = race.contains(active);
  const visible = new Set(rows.map(({ code }) => code));
  for (const [code, { row }] of nodes) row.hidden = !visible.has(code);
  rows.forEach((market, index) => {
    const node = nodes.get(market.code);
    const isSelected = market.code === selected.code;
    const right = position(market.total);
    node.row.style.transform = `translateY(calc(${index} * var(--row-height)))`;
    node.button.setAttribute("aria-pressed", String(isSelected));
    node.button.setAttribute("aria-label", `第 ${market.rank} 名，${market.name}，${market.index}，${formatter(market.total)}`);
    node.rank.textContent = String(market.rank).padStart(2, "0");
    node.bar.style.left = `${Math.min(zero, right)}%`;
    node.bar.style.width = `${Math.abs(right - zero)}%`;
    node.bar.classList.toggle("negative", market.total < 0);
    node.bar.classList.toggle("leading", index === 0 && market.total > 0);
    node.value.textContent = formatter(market.total);
    node.value.className = `row-value ${sign(market.total)}`;
    if (race.children[index] !== node.row) race.insertBefore(node.row, race.children[index]);
  });
  race.style.height = `calc(${rows.length} * var(--row-height))`;
  if (keepFocus && active.parentElement.hidden === false && document.activeElement !== active) {
    active.focus({ preventScroll: true });
  }
}

function renderMetrics(rows) {
  const leader = rows[0];
  const middle = (rows.length - 1) / 2;
  const median = (rows[Math.floor(middle)].total + rows[Math.ceil(middle)].total) / 2;
  setChange("leader-return", leader.total);
  text("leader-name", rows[1]?.rank === 1 ? "并列" : leader.name);
  setChange("market-median", median);
  text("gainers", rows.filter(({ total }) => total > 0).length);
  text("market-count", `/ ${rows.length} 个`);
}

function canvasContext(canvas) {
  const { width, height } = canvas.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext("2d");
  ctx.scale(ratio, ratio);
  return { ctx, width, height };
}

function drawSpark(market, { start, month }) {
  const { ctx, width, height } = canvasContext(spark);
  const values = market.closes.slice(start + previous, month + previous + 1).map((close) => change(market.baseline, close));
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const span = Math.max(max - min, 1);
  const point = (value, i) => [
    4 + i * (width - 8) / (Math.max(2, values.length) - 1),
    height - 9 - (height - 18) * ((value - min) / span),
  ];
  const points = values.map(point);
  const [endX, endY] = points.at(-1);
  const baseY = point(0, 0)[1];
  const up = market.total >= 0;
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, up ? "#50e4bc49" : "#ff92a246");
  gradient.addColorStop(1, up ? "#50e4bc03" : "#ff92a203");
  if (points.length > 1) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], height);
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.lineTo(endX, height);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.setLineDash([4, 4]);
  ctx.moveTo(0, baseY);
  ctx.lineTo(width, baseY);
  ctx.strokeStyle = "#536b82";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = up ? "#5be8c2" : "#ff92a2";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(endX, endY, 3, 0, 2 * Math.PI);
  ctx.fillStyle = ctx.strokeStyle;
  ctx.fill();
  spark.setAttribute("aria-label", `${market.index}自${monthLabel(months[start])}至${monthLabel(months[month])}的月度累计走势，累计${formatter(market.total)}`);
}

function sourceLink(label, url) {
  const link = document.createElement("a");
  link.textContent = label;
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

function renderDetail(market, period) {
  const startMonth = compactMonth(months[period.start]);
  const endMonth = compactMonth(months[period.month]);
  text("detail-flag", market.flag);
  byId("detail-flag").classList.toggle("market-code-icon", /^[A-Z]{2}$/.test(market.flag));
  text("detail-name", market.name);
  text("detail-index", `${market.index} · ${market.currency}`);
  setChange("detail-return", market.total);
  text("detail-period", `${startMonth} – ${endMonth} 累计涨跌`);
  text("detail-rank", `第 ${market.rank} 名`);
  const hasHistory = Boolean(market.closes);
  byId("spark").hidden = !hasHistory;
  byId("detail-close-row").hidden = !hasHistory;
  byId("detail-month-row").hidden = !hasHistory;
  if (hasHistory) {
    text("spark-start", startMonth);
    text("spark-end", endMonth);
    text("detail-close", number.format(market.close));
    setChange("detail-month-return", market.monthly);
    drawSpark(market, period);
  }
  const detailSources = byId("detail-sources");
  if (detailSources.dataset.market !== market.code) {
    detailSources.dataset.market = market.code;
    if (market.sourceUrls) {
      const [startUrl, endUrl] = market.sourceUrls;
      detailSources.replaceChildren(sourceLink("基准月来源", startUrl), " · ", sourceLink("截止月来源", endUrl));
    } else {
      detailSources.replaceChildren(sourceLink(sources[0].name, sources[0].url));
    }
  }
}

function renderTable(rows, period, monthly) {
  const fragment = document.createDocumentFragment();
  rows.forEach((market) => {
    const row = document.createElement("tr");
    row.insertCell().textContent = market.rank;
    row.insertCell().textContent = `${market.flag} ${market.name}`;
    row.insertCell().textContent = market.index;
    if (monthly) {
      row.insertCell().textContent = number.format(market.baseline);
      row.insertCell().textContent = number.format(market.close);
      const monthlyCell = row.insertCell();
      monthlyCell.textContent = formatter(market.monthly);
      monthlyCell.className = sign(market.monthly);
    }
    const totalCell = row.insertCell();
    totalCell.textContent = formatter(market.total);
    totalCell.className = sign(market.total);
    fragment.append(row);
  });
  byId("table-body").replaceChildren(fragment);
  const interval = monthly ? `${monthLabel(months[period.month])}末` : `${fiveYear.start} 至 ${fiveYear.end}`;
  text("data-caption", `${interval} · ${rows.length} 个市场`);
}

function render() {
  const monthly = state.view === "monthly";
  const period = monthly ? state : fiveYearPeriod;
  const rows = rankedMarkets(period);
  const selected = rows.find(({ code }) => code === state.selected) || rows[0];
  const startMonth = compactMonth(months[period.start]);
  const month = months[period.month];
  const endMonth = compactMonth(month);
  text("ranking-context", `${startMonth} – ${endMonth} · 本币 · 月末收盘`);
  if (monthly) {
    text("first-month", startMonth);
    text("last-month", compactMonth(months[last]));
    text("cursor-month", endMonth);
    slider.min = state.start;
    slider.max = last;
    slider.value = state.month;
    slider.setAttribute("aria-valuetext", monthLabel(month));
    slider.style.setProperty("--progress", `${100 * (state.month - state.start) / Math.max(1, last - state.start)}%`);
  }
  renderMetrics(rows);
  renderChart(rows, selected);
  renderDetail(selected, period);
  renderTable(rows, period, monthly);
}

function showPlayback() {
  playback.querySelector("span").textContent = state.timer ? "暂停" : "播放";
  playback.querySelector("use").setAttribute("href", state.timer ? "#icon-pause" : "#icon-play");
  playback.setAttribute("aria-label", state.timer ? "暂停排名变化" : "播放排名变化");
}

function pause() {
  clearInterval(state.timer);
  state.timer = null;
  showPlayback();
}

function togglePlayback() {
  if (state.timer) {
    pause();
    return;
  }
  if (state.month === last) state.month = state.start;
  render();
  state.timer = setInterval(() => {
    state.month += 1;
    render();
    if (state.month === last) {
      pause();
      text("announcement", `已播放到${monthLabel(months[last])}。`);
    }
  }, 420);
  showPlayback();
}

function monthlyCsvRows() {
  const rows = [["月份", "市场", "代表指数", "代码", "本币", "月末点位", "区间基准月份", "区间累计涨跌 (%)", "数据来源", "授权条款"]];
  const visible = visibleMarkets();
  for (let i = state.start; i <= last; i += 1) {
    for (const market of visible) {
      const close = market.closes[i + previous];
      const total = change(market.closes[state.start + previous], close);
      rows.push([months[i], market.name, market.index, market.code, market.currency, close, months[state.start], total.toFixed(4), attribution, licenseUrl]);
    }
  }
  return rows;
}

function fiveYearCsvRows() {
  const rows = [["排名", "市场", "代表指数", "代码", "本币", "基准月份", "截止月份", "累计涨跌 (%)", "基准月数据来源", "截止月数据来源"]];
  for (const market of rankedMarkets(fiveYearPeriod)) {
    const sourceUrls = market.sourceUrls || [sources[0].url, sources[0].url];
    rows.push([market.rank, market.name, market.index, market.code, market.currency, fiveYear.start, fiveYear.end, market.total.toFixed(2), ...sourceUrls]);
  }
  return rows;
}

function exportCsv() {
  const monthly = state.view === "monthly";
  const rows = monthly ? monthlyCsvRows() : fiveYearCsvRows();
  const start = monthly ? months[state.start] : fiveYear.start;
  const end = monthly ? months[last] : fiveYear.end;
  const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `global-markets-${monthly ? "monthly" : "ranking"}-${state.region}-${start}-${end}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function drawGlobe() {
  const { ctx, width, height } = canvasContext(byId("globe"));
  const radius = height * .57;
  const centerX = width * .55;
  const centerY = height * .59;
  const rotation = -.35;
  const tilt = .28;
  const glow = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius * 1.3);
  glow.addColorStop(0, "#1c786627");
  glow.addColorStop(1, "#12403300");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  function place(latitude, longitude) {
    const lon = longitude + rotation;
    const z = Math.cos(latitude) * Math.cos(lon);
    const y = Math.sin(latitude);
    return [
      centerX + radius * Math.cos(latitude) * Math.sin(lon),
      centerY - radius * (y * Math.cos(tilt) - z * Math.sin(tilt)),
      z * Math.cos(tilt) + y * Math.sin(tilt),
    ];
  }
  const radians = (degrees) => degrees * Math.PI / 180;
  for (let lat = -81; lat <= 81; lat += 9) {
    for (let lon = -180; lon < 180; lon += 9) {
      const [x, y, z] = place(radians(lat), radians(lon));
      if (z <= 0) continue;
      ctx.beginPath();
      ctx.arc(x, y, .65 + z * .48, 0, 2 * Math.PI);
      ctx.fillStyle = `rgba(96, 222, 189, ${.10 + z * .33})`;
      ctx.fill();
    }
  }
  for (const [lat, lon] of [[51.5, -.1], [50.1, 8.7], [19.1, 72.9], [40.7, -74], [-23.6, -46.6]]) {
    const [x, y, z] = place(radians(lat), radians(lon));
    if (z <= 0) continue;
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, 2 * Math.PI);
    ctx.strokeStyle = "#82e7cc44";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 2.3, 0, 2 * Math.PI);
    ctx.fillStyle = "#81e6ca99";
    ctx.fill();
  }
}

function updateViewControls() {
  const monthly = state.view === "monthly";
  const middleEast = region.querySelector('option[value="middle-east"]');
  middleEast.hidden = middleEast.disabled = monthly;
  if (!visibleMarkets().length) state.region = region.value = "all";
  for (const button of viewButtons) button.setAttribute("aria-pressed", String(button.dataset.view === state.view));
  for (const heading of monthlyColumns) heading.hidden = !monthly;
  byId("timeline").hidden = !monthly;
  byId("period-controls").hidden = !monthly;
  byId("download").title = monthly ? "导出所选地区和区间的月度数据" : "导出所选地区的五年累计涨跌";
}

function initialize() {
  buildRows();
  const snapshot = byId("snapshot-date");
  snapshot.textContent = monthLabel(months[last]);
  snapshot.dateTime = months[last];
  text("methodology", methodology);
  const footer = byId("sources");
  footer.append("月度回放来源　");
  sources.forEach(({ name, url }, index) => {
    if (index > 0) footer.append(" · ");
    footer.append(sourceLink(name, url));
  });
  footer.append(`　｜　快照整理于 ${updated}`);
  for (const button of viewButtons) {
    button.addEventListener("click", () => {
      if (state.view === button.dataset.view) return;
      pause();
      state.view = button.dataset.view;
      updateViewControls();
      render();
    });
  }
  for (const button of periodButtons) {
    button.addEventListener("click", () => {
      pause();
      state.start = Math.max(0, last - Number(button.dataset.months));
      state.month = last;
      periodButtons.forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
      render();
    });
  }
  slider.addEventListener("input", () => {
    pause();
    state.month = Number(slider.value);
    render();
  });
  region.addEventListener("change", (event) => {
    state.region = event.target.value;
    if (!visibleMarkets().some(({ code }) => code === state.selected)) state.selected = null;
    render();
  });
  byId("reset").addEventListener("click", () => {
    pause();
    state.month = state.start;
    render();
  });
  playback.addEventListener("click", togglePlayback);
  byId("download").addEventListener("click", exportCsv);
  const navigation = [...document.querySelectorAll(".main-nav a")];
  function updateNavigation() {
    const active = location.hash === "#data" || location.hash === "#method" ? "#data" : "#overview";
    navigation.forEach((link) => link.classList.toggle("active", link.hash === active));
  }
  window.addEventListener("hashchange", updateNavigation);
  updateNavigation();
  const resize = new ResizeObserver(() => {
    render();
    drawGlobe();
  });
  resize.observe(chart);
  updateViewControls();
  render();
  drawGlobe();
  requestAnimationFrame(() => requestAnimationFrame(() => chart.classList.add("animate")));
}

initialize();
