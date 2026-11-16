'use strict';

const API_BASE = '/api';
const TOKEN_KEY = 'propertypilot_token';
const state = {
  token: localStorage.getItem(TOKEN_KEY) || '',
  user: null,
  properties: [],
  savedIds: [],
  compareIds: [],
  activePage: 'overview',
  charts: { yield: null, loan: null, compare: null },
  lastCalculation: null,
  adminOverview: null,
  integrations: null,
  externalListings: []
};

const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}
function initials(name) {
  return String(name || 'Investor').trim().split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase();
}
function currency(value, decimals = 0) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: decimals, minimumFractionDigits: decimals }).format(Number(value) || 0);
}
function compactMoney(value) {
  const number = Number(value) || 0;
  if (Math.abs(number) >= 10000000) return `₹${(number / 10000000).toFixed(2)} Cr`;
  if (Math.abs(number) >= 100000) return `₹${(number / 100000).toFixed(2)} L`;
  return currency(number);
}
function percent(value, decimals = 1) { return `${(Number(value) || 0).toFixed(decimals)}%`; }
function grossYield(property) { return property.price > 0 ? property.monthlyRent * 12 / property.price * 100 : 0; }
function netYield(property) { return property.price > 0 ? (property.monthlyRent - (property.maintenance || 0)) * 12 / property.price * 100 : 0; }
function prettyDate(date) {
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(date));
}
function timeAgo(value) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}
function toast(message, type = 'success') {
  const region = $('#toast-region');
  const item = document.createElement('div');
  item.className = `toast ${type === 'error' ? 'error' : ''}`;
  item.innerHTML = `<i data-lucide="${type === 'error' ? 'alert-circle' : 'check-circle-2'}"></i><span>${escapeHtml(message)}</span>`;
  region.appendChild(item);
  refreshIcons();
  setTimeout(() => item.remove(), 3400);
}
function refreshIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons();
}

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${API_BASE}${path}`, { ...options, headers, body: options.body === undefined ? undefined : JSON.stringify(options.body) });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && state.token && !path.startsWith('/auth/')) {
      await forceLogout('Your session expired. Please sign in again.');
    }
    throw new Error(payload.error || `Request failed (${response.status}).`);
  }
  return payload;
}

function showAuth(mode = 'login') {
  $('#auth-screen').classList.remove('hidden');
  $('#app-shell').classList.add('hidden');
  const login = mode === 'login';
  $('#login-form').classList.toggle('hidden', !login);
  $('#register-form').classList.toggle('hidden', login);
  $('#auth-title').textContent = login ? 'Welcome back' : 'Create your account';
  $('#auth-subtitle').textContent = login ? 'Sign in to continue to your investment workspace.' : 'Set up your workspace and start evaluating opportunities.';
  $('#auth-switch-text').textContent = login ? 'New to PropertyPilot?' : 'Already have an account?';
  $('#auth-switch-button').textContent = login ? 'Create an account' : 'Sign in instead';
  refreshIcons();
}
function showApp() {
  $('#auth-screen').classList.add('hidden');
  $('#app-shell').classList.remove('hidden');
  const user = state.user;
  $('#sidebar-name').textContent = user.name;
  $('#sidebar-role').textContent = user.role === 'admin' ? 'Platform administrator' : 'Investor account';
  $('#sidebar-avatar').textContent = initials(user.name);
  $('#topbar-name').textContent = user.name;
  $('#topbar-role').textContent = user.role === 'admin' ? 'Administrator' : 'Investor';
  $('#topbar-avatar').textContent = initials(user.name);
  $('#welcome-name').textContent = user.name.split(' ')[0];
  $('#admin-nav-link').classList.toggle('hidden', user.role !== 'admin');
  const now = new Date();
  $('#topbar-date').textContent = new Intl.DateTimeFormat('en-US', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }).format(now).toUpperCase();
  refreshIcons();
}

async function signIn(email, password) {
  const response = await api('/auth/login', { method: 'POST', body: { email, password } });
  state.token = response.token;
  state.user = response.user;
  localStorage.setItem(TOKEN_KEY, state.token);
  await enterWorkspace();
}
async function registerAccount(name, email, password) {
  const response = await api('/auth/register', { method: 'POST', body: { name, email, password } });
  state.token = response.token;
  state.user = response.user;
  localStorage.setItem(TOKEN_KEY, state.token);
  await enterWorkspace();
  toast('Your account is ready. Welcome to PropertyPilot.');
}
async function forceLogout(message) {
  const token = state.token;
  state.token = '';
  state.user = null;
  localStorage.removeItem(TOKEN_KEY);
  if (token) fetch(`${API_BASE}/auth/logout`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
  state.properties = [];
  state.savedIds = [];
  state.compareIds = [];
  state.activePage = 'overview';
  showAuth('login');
  if (message) toast(message, 'error');
}
async function logout() {
  try { await api('/auth/logout', { method: 'POST' }); } catch (_) { /* local sign-out still proceeds */ }
  await forceLogout();
  toast('You have signed out.');
}

async function enterWorkspace() {
  showApp();
  await Promise.all([loadProperties(), loadFavorites(), loadIntegrations()]);
  setupCityFilter();
  updateOverviewMetrics();
  renderFeatured();
  renderProperties();
  renderSaved();
  navigateTo('overview');
  await runCalculation(readCalculatorInputs(), false);
  if (state.user.role === 'admin') await loadAdminOverview();
  refreshIcons();
}

async function restoreSession() {
  if (!state.token) return showAuth('login');
  try {
    const response = await api('/auth/me');
    state.user = response.user;
    await enterWorkspace();
  } catch (_) {
    state.token = '';
    localStorage.removeItem(TOKEN_KEY);
    showAuth('login');
  }
}

async function loadProperties() {
  const response = await api('/properties');
  state.properties = response.properties || [];
  $('#nav-property-count').textContent = state.properties.length;
}
async function loadFavorites() {
  const response = await api('/favorites');
  state.savedIds = response.ids || [];
  $('#metric-saved').textContent = state.savedIds.length;
  if ($('#nav-saved-count')) $('#nav-saved-count').textContent = state.savedIds.length;
}
function setupCityFilter() {
  const cities = [...new Set(state.properties.map(property => property.city))].sort();
  const select = $('#city-filter');
  const current = select.value;
  select.innerHTML = '<option value="">All cities</option>' + cities.map(city => `<option value="${escapeHtml(city)}">${escapeHtml(city)}</option>`).join('');
  if (cities.includes(current)) select.value = current;
  const homeSelect = $('#home-city-filter');
  if (homeSelect) {
    const homeCurrent = homeSelect.value;
    homeSelect.innerHTML = '<option value="">All locations</option>' + cities.map(city => `<option value="${escapeHtml(city)}">${escapeHtml(city)}</option>`).join('');
    if (cities.includes(homeCurrent)) homeSelect.value = homeCurrent;
  }
}

function updateOverviewMetrics() {
  const count = state.properties.length;
  const averageYield = count ? state.properties.reduce((sum, property) => sum + grossYield(property), 0) / count : 0;
  const averagePrice = count ? state.properties.reduce((sum, property) => sum + property.price, 0) / count : 0;
  $('#metric-properties').textContent = count;
  $('#metric-yield').textContent = percent(averageYield);
  $('#metric-price').textContent = compactMoney(averagePrice);
  $('#metric-saved').textContent = state.savedIds.length;
  if ($('#nav-saved-count')) $('#nav-saved-count').textContent = state.savedIds.length;
  $('#listing-count').textContent = count;
  renderYieldChart();
  renderSignals();
}
function renderSignals() {
  const top = [...state.properties].sort((a, b) => grossYield(b) - grossYield(a))[0];
  const signals = [
    { icon: 'trending-up', cls: 'signal-positive', title: top ? `${top.city} yield leader` : 'Compare local markets', body: top ? `${top.title} has the highest gross yield in this sample (${percent(grossYield(top))}).` : 'Add properties to start comparing market assumptions.' },
    { icon: 'wallet', cls: 'signal-neutral', title: 'Financing matters', body: 'A high EMI can turn positive rental income into negative monthly cash flow.' },
    { icon: 'scale', cls: 'signal-warning', title: 'Use net numbers', body: 'Include maintenance, vacancy and transaction costs before comparing returns.' }
  ];
  $('#signal-list').innerHTML = signals.map(signal => `<div class="signal-item"><span class="signal-icon ${signal.cls}"><i data-lucide="${signal.icon}"></i></span><div><strong>${escapeHtml(signal.title)}</strong><p>${escapeHtml(signal.body)}</p></div></div>`).join('');
  refreshIcons();
}

function chartDefaults() {
  return {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { backgroundColor: '#13283a', padding: 10, titleFont: { family: 'DM Sans', size: 10 }, bodyFont: { family: 'DM Sans', size: 10 }, cornerRadius: 7 } }
  };
}
function renderYieldChart() {
  const groups = {};
  state.properties.forEach(property => {
    groups[property.city] ||= { total: 0, count: 0 };
    groups[property.city].total += grossYield(property);
    groups[property.city].count += 1;
  });
  const sorted = Object.entries(groups).map(([city, value]) => ({ city, yield: value.total / value.count })).sort((a, b) => b.yield - a.yield);
  const canvas = $('#yield-chart');
  if (!canvas || !window.Chart) return;
  if (state.charts.yield) state.charts.yield.destroy();
  state.charts.yield = new Chart(canvas, {
    type: 'bar',
    data: { labels: sorted.map(item => item.city), datasets: [{ data: sorted.map(item => Number(item.yield.toFixed(2))), backgroundColor: sorted.map((_, index) => index === 0 ? '#2bb99a' : '#9bdccb'), borderRadius: 5, borderSkipped: false, maxBarThickness: 32 }] },
    options: { ...chartDefaults(), indexAxis: 'y', scales: { x: { beginAtZero: true, grid: { color: '#eff2f5', drawBorder: false }, border: { display: false }, ticks: { color: '#9aa5b0', font: { family: 'DM Sans', size: 9 }, callback: value => `${value}%` } }, y: { grid: { display: false }, border: { display: false }, ticks: { color: '#67778a', font: { family: 'DM Sans', size: 9 } } } } }
  });
}

function propertyCard(property) {
  const saved = state.savedIds.includes(property.id);
  const compared = state.compareIds.includes(property.id);
  const image = property.image || 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85';
  const beds = Number(property.bedrooms) > 0 ? `<span><i data-lucide="bed-double"></i>${property.bedrooms} beds</span>` : '';
  const baths = Number(property.bathrooms) > 0 ? `<span><i data-lucide="bath"></i>${property.bathrooms} baths</span>` : '';
  return `<article class="property-card">
    <div class="property-image"><img src="${escapeHtml(image)}" alt="${escapeHtml(property.title)}" loading="lazy" onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80'"><span class="property-status">${escapeHtml(property.status || 'Available')}</span><div class="property-image-actions"><button type="button" data-action="save" data-id="${escapeHtml(property.id)}" class="${saved ? 'is-saved' : ''}" title="${saved ? 'Remove from saved' : 'Save property'}" aria-label="${saved ? 'Unsave' : 'Save'} ${escapeHtml(property.title)}"><i data-lucide="heart" ${saved ? 'fill="currentColor"' : ''}></i></button></div></div>
    <div class="property-card-body"><div class="property-location"><i data-lucide="map-pin"></i>${escapeHtml(property.locality)}, ${escapeHtml(property.city)}</div><div class="property-title-row"><h4 title="${escapeHtml(property.title)}">${escapeHtml(property.title)}</h4><span class="property-type">${escapeHtml(property.type)}</span></div>
    <div class="property-specs">${beds}${baths}<span><i data-lucide="ruler"></i>${Number(property.area).toLocaleString('en-IN')} sq ft</span></div>
    <div class="property-price-row"><div class="property-price">${compactMoney(property.price)}<small>asking price</small></div><span class="yield-chip">${percent(grossYield(property))} yield</span></div>
    <div class="property-card-bottom"><span class="property-rent">Rent est. ${compactMoney(property.monthlyRent)}/mo</span><div class="property-card-actions"><button class="mini-action ${compared ? 'selected' : ''}" data-action="compare" data-id="${escapeHtml(property.id)}"><i data-lucide="${compared ? 'check' : 'scale'}"></i>${compared ? 'Added' : 'Compare'}</button></div></div></div></article>`;
}
function renderFeatured() {
  const picks = [...state.properties].sort((a, b) => grossYield(b) - grossYield(a)).slice(0, 6);
  $('#featured-properties').innerHTML = picks.map(propertyCard).join('') || '<div class="empty-state"><h3>No listings yet</h3><p>Properties will appear here when they are added.</p></div>';
  refreshIcons();
}
function getFilteredProperties() {
  const search = $('#property-search').value.trim().toLowerCase();
  const city = $('#city-filter').value.toLowerCase();
  const type = $('#type-filter').value.toLowerCase();
  const sort = $('#sort-filter').value;
  let items = state.properties.filter(property => {
    const haystack = `${property.title} ${property.locality} ${property.city} ${property.description || ''}`.toLowerCase();
    return (!search || haystack.includes(search)) && (!city || property.city.toLowerCase() === city) && (!type || property.type.toLowerCase() === type);
  });
  if (sort === 'yield') items.sort((a, b) => grossYield(b) - grossYield(a));
  if (sort === 'price-low') items.sort((a, b) => a.price - b.price);
  if (sort === 'price-high') items.sort((a, b) => b.price - a.price);
  if (sort === 'recommended') items.sort((a, b) => grossYield(b) - grossYield(a));
  return items;
}
function renderProperties() {
  const items = getFilteredProperties();
  $('#all-properties').innerHTML = items.map(propertyCard).join('');
  $('#results-label').textContent = `Showing ${items.length} of ${state.properties.length} properties`;
  $('#property-empty').classList.toggle('hidden', items.length !== 0);
  $('#all-properties').classList.toggle('hidden', items.length === 0);
  refreshIcons();
}
async function toggleFavorite(id) {
  const saved = state.savedIds.includes(id);
  const response = await api(`/favorites/${encodeURIComponent(id)}`, { method: saved ? 'DELETE' : 'POST' });
  state.savedIds = response.ids || [];
  $('#metric-saved').textContent = state.savedIds.length;
  if ($('#nav-saved-count')) $('#nav-saved-count').textContent = state.savedIds.length;
  renderProperties(); renderFeatured(); renderSaved();
  toast(saved ? 'Removed from your saved properties.' : 'Property saved to your shortlist.');
}
function renderSaved() {
  const saved = state.properties.filter(property => state.savedIds.includes(property.id));
  $('#saved-properties').innerHTML = saved.map(propertyCard).join('');
  $('#saved-empty').classList.toggle('hidden', saved.length !== 0);
  $('#saved-properties').classList.toggle('hidden', saved.length === 0);
  refreshIcons();
}

function toggleCompare(id) {
  if (state.compareIds.includes(id)) {
    state.compareIds = state.compareIds.filter(item => item !== id);
  } else {
    if (state.compareIds.length >= 3) return toast('Compare up to three properties at a time.', 'error');
    state.compareIds.push(id);
  }
  $('#compare-nav-count').textContent = state.compareIds.length;
  renderProperties(); renderFeatured(); renderCompare();
}
function renderCompare() {
  const selected = state.compareIds.map(id => state.properties.find(property => property.id === id)).filter(Boolean);
  $('#compare-count').textContent = selected.length;
  $('#compare-nav-count').textContent = selected.length;
  if (!selected.length) {
    $('#compare-content').innerHTML = `<div class="empty-state"><span><i data-lucide="scale"></i></span><h3>Your comparison starts here</h3><p>Add properties from Explore properties using the compare control on each card.</p><button class="btn btn-primary" data-page="properties">Explore listings <i data-lucide="arrow-right"></i></button></div>`;
    refreshIcons(); return;
  }
  const rows = [
    ['Asking price', p => compactMoney(p.price), p => p.price, 'min'],
    ['Monthly rent', p => compactMoney(p.monthlyRent), p => p.monthlyRent, 'max'],
    ['Gross rental yield', p => percent(grossYield(p)), p => grossYield(p), 'max'],
    ['Net yield before financing', p => percent(netYield(p)), p => netYield(p), 'max'],
    ['Monthly maintenance', p => compactMoney(p.maintenance || 0), p => p.maintenance || 0, 'min'],
    ['Carpet / built-up area', p => `${Number(p.area).toLocaleString('en-IN')} sq ft`, p => p.area, 'max'],
    ['Price per sq ft', p => currency(p.price / p.area), p => p.price / p.area, 'min'],
    ['Property type', p => escapeHtml(p.type), () => null, null],
    ['Current status', p => escapeHtml(p.status || 'Available'), () => null, null]
  ];
  const header = `<tr><th>PROPERTY DETAILS</th>${selected.map(p => `<td><div class="compare-property-head"><img src="${escapeHtml(p.image || '')}" alt="" onerror="this.style.display='none'"><strong>${escapeHtml(p.title)}</strong><span>${escapeHtml(p.locality)}, ${escapeHtml(p.city)}</span><button class="compare-remove" data-action="compare" data-id="${escapeHtml(p.id)}">Remove from comparison ×</button></div></td>`).join('')}${selected.length < 3 ? '<td><button class="btn btn-secondary" data-page="properties"><i data-lucide="plus"></i> Add property</button></td>' : ''}</tr>`;
  const body = rows.map(([label, formatter, accessor, best]) => {
    const values = selected.map(p => accessor(p));
    const comparable = values.filter(value => value !== null && value !== undefined);
    const bestValue = comparable.length ? (best === 'min' ? Math.min(...comparable) : Math.max(...comparable)) : null;
    return `<tr><th>${label}</th>${selected.map((p, index) => `<td class="${bestValue !== null && values[index] === bestValue ? 'best-value' : ''}">${formatter(p)}</td>`).join('')}${selected.length < 3 ? '<td>—</td>' : ''}</tr>`;
  }).join('');
  const compareSlot = selected.length < 3 ? '<td>—</td>' : '';
  $('#compare-content').innerHTML = `<div class="compare-table-wrap"><table class="compare-table"><tbody>${header}${body}</tbody></table></div><article class="panel compare-chart-panel"><div class="panel-heading"><div><h3>Rental yield comparison</h3><p>Annual gross rental yield, before costs and financing</p></div><span class="chart-period">GROSS YIELD</span></div><div class="compare-chart-wrap"><canvas id="compare-chart"></canvas></div></article>`;
  const canvas = $('#compare-chart');
  if (canvas && window.Chart) {
    if (state.charts.compare) state.charts.compare.destroy();
    state.charts.compare = new Chart(canvas, {
      type: 'bar', data: { labels: selected.map(p => p.title), datasets: [{ label: 'Gross yield', data: selected.map(p => Number(grossYield(p).toFixed(2))), backgroundColor: ['#30b99b','#86cbbb','#b5dcd3'], borderRadius: 6, maxBarThickness: 55 }] },
      options: { ...chartDefaults(), scales: { x: { grid: { display: false }, border: { display: false }, ticks: { color: '#718093', font: { family: 'DM Sans', size: 9 }, maxRotation: 0, minRotation: 0 } }, y: { beginAtZero: true, grid: { color: '#eff2f5' }, border: { display: false }, ticks: { color: '#9aa5b0', font: { family: 'DM Sans', size: 9 }, callback: value => `${value}%` } } } }
    });
  }
  refreshIcons();
}

function readCalculatorInputs() {
  return {
    price: Number($('#calc-price').value), downPaymentPercent: Number($('#calc-down').value), annualInterestRate: Number($('#calc-interest').value),
    tenureYears: Number($('#calc-tenure').value), monthlyRent: Number($('#calc-rent').value), maintenance: Number($('#calc-maintenance').value),
    vacancyRate: Number($('#calc-vacancy').value), appreciationRate: Number($('#calc-appreciation').value), holdingYears: Number($('#calc-holding').value),
    transactionCostPercent: Number($('#calc-costs').value)
  };
}
async function runCalculation(inputs, notify = true) {
  const button = $('#calculate-button');
  if (button) button.disabled = true;
  try {
    const response = await api('/calculations/investment', { method: 'POST', body: inputs });
    state.lastCalculation = response.result;
    renderCalculation(response.result);
    if (notify) toast('Investment model updated.');
  } catch (error) {
    if (notify) toast(error.message, 'error');
  } finally {
    if (button) button.disabled = false;
  }
}
function renderCalculation(result) {
  const r = result;
  $('#result-emi').textContent = currency(r.emi);
  $('#result-loan').textContent = compactMoney(r.loanAmount);
  $('#result-investment').textContent = compactMoney(r.initialInvestment);
  $('#result-interest').textContent = compactMoney(r.totalInterest);
  $('#result-yield').textContent = percent(r.netYield);
  $('#result-cashflow').textContent = `${r.monthlyCashFlow < 0 ? '−' : '+'}${currency(Math.abs(r.monthlyCashFlow))}`;
  $('#result-cashflow').classList.toggle('negative-value', r.monthlyCashFlow < 0);
  $('#result-roi').textContent = percent(r.projectedRoi);
  $('#result-value').textContent = compactMoney(r.projectedValue);
  $('#result-holding-note').textContent = `After ${r.inputs.holdingYears} years`;
  const principalShare = r.loanAmount + r.totalInterest > 0 ? r.loanAmount / (r.loanAmount + r.totalInterest) * 100 : 100;
  $('#chart-principal').textContent = `${Math.round(principalShare)}%`;
  $('#legend-principal').textContent = compactMoney(r.loanAmount);
  $('#legend-interest').textContent = compactMoney(r.totalInterest);
  $('#legend-rent').textContent = compactMoney(r.netRent * 12);
  const coverage = r.emi > 0 ? Math.max(0, Math.min(100, r.netRent / r.emi * 100)) : 100;
  $('#rent-coverage').textContent = `${Math.round(coverage)}%`;
  $('#coverage-bar').style.width = `${coverage}%`;
  renderLoanChart(r);
}
function renderLoanChart(result) {
  const canvas = $('#loan-chart');
  if (!canvas || !window.Chart) return;
  if (state.charts.loan) state.charts.loan.destroy();
  const principal = Math.max(0, result.loanAmount);
  const interest = Math.max(0, result.totalInterest);
  state.charts.loan = new Chart(canvas, {
    type: 'doughnut', data: { labels: ['Principal', 'Interest'], datasets: [{ data: [principal || 1, interest || 0], backgroundColor: ['#30b99a','#738fe9'], borderWidth: 0, hoverOffset: 3, spacing: 3 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '76%', plugins: { legend: { display: false }, tooltip: { backgroundColor: '#13283a', padding: 9, callbacks: { label: context => `${context.label}: ${compactMoney(context.raw)}` } } } }
  });
}

function navigateTo(page) {
  if (page === 'admin' && state.user?.role !== 'admin') return toast('Administrator access is required.', 'error');
  state.activePage = page;
  $$('.page-section').forEach(section => section.classList.toggle('active', section.id === `page-${page}`));
  $$('.nav-link').forEach(link => link.classList.toggle('active', link.dataset.page === page));
  const titles = { overview: 'Discover', properties: 'Properties', compare: 'Compare', calculator: 'Investment tools', saved: 'Saved', admin: 'Admin' };
  $('#breadcrumb-current').textContent = titles[page] || 'Workspace';
  $('#sidebar').classList.remove('open');
  if (page === 'compare') renderCompare();
  if (page === 'saved') renderSaved();
  if (page === 'admin' && state.user.role === 'admin') loadAdminOverview().catch(error => toast(error.message, 'error'));
  if (page === 'properties') renderProperties();
  refreshIcons();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function loadAdminOverview() {
  if (state.user?.role !== 'admin') return;
  const response = await api('/admin/overview');
  state.adminOverview = response;
  const stats = response.stats;
  $('#admin-total-properties').textContent = stats.totalProperties;
  $('#admin-active-users').textContent = stats.activeUsers;
  $('#admin-total-value').textContent = compactMoney(stats.totalValue);
  $('#admin-average-yield').textContent = percent(stats.averageGrossYield);
  $('#admin-property-count').textContent = `${stats.totalProperties} LISTINGS`;
  $('#admin-user-count').textContent = `${response.users.length} USERS`;
  renderAdminProperties();
  renderAdminUsers(response.users);
  renderAdminActivity(response.auditLog);
}
function renderAdminProperties() {
  const body = $('#admin-properties-table');
  if (!state.properties.length) {
    body.innerHTML = '<tr><td colspan="6">No properties have been added.</td></tr>';
    return;
  }
  body.innerHTML = state.properties.map(property => `<tr><td><div class="table-property"><img src="${escapeHtml(property.image || '')}" alt="" onerror="this.style.display='none'"><div><strong>${escapeHtml(property.title)}</strong><span>${escapeHtml(property.locality)}</span></div></div></td><td>${escapeHtml(property.city)}</td><td>${compactMoney(property.price)}</td><td><span class="table-yield">${percent(grossYield(property))}</span></td><td><span class="status-pill">${escapeHtml(property.status || 'Available')}</span></td><td><div class="table-actions"><button data-action="edit-property" data-id="${escapeHtml(property.id)}" title="Edit"><i data-lucide="pencil"></i></button><button class="delete" data-action="delete-property" data-id="${escapeHtml(property.id)}" title="Delete"><i data-lucide="trash-2"></i></button></div></td></tr>`).join('');
  refreshIcons();
}
function renderAdminUsers(users) {
  const list = $('#admin-users-list');
  if (!users.length) {
    list.innerHTML = '<div class="admin-user-empty">No registered accounts yet.</div>';
    return;
  }
  list.innerHTML = users.map(user => `<div class="admin-user-item"><div class="user-mini-avatar">${escapeHtml(initials(user.name))}</div><div class="admin-user-meta"><strong>${escapeHtml(user.name)} ${user.role === 'admin' ? '<span style="color:#c2944a;font-size:7px">ADMIN</span>' : ''}</strong><span>${escapeHtml(user.email)}</span></div>${user.role === 'admin' ? '<span class="status-pill">Protected</span>' : `<button class="user-status ${user.active ? '' : 'disabled'}" data-action="toggle-user" data-id="${escapeHtml(user.id)}" data-active="${user.active}">${user.active ? 'ACTIVE' : 'DISABLED'}</button>`}</div>`).join('');
}
function renderAdminActivity(logs) {
  const icons = { 'Signed in': 'log-in', 'Account created': 'user-plus', 'Ran investment analysis': 'calculator', 'Created property': 'plus-square', 'Updated property': 'pencil', 'Deleted property': 'trash-2', 'Enabled user account': 'user-check', 'Disabled user account': 'user-x' };
  $('#admin-activity-list').innerHTML = logs.length ? logs.map(log => `<div class="activity-item"><span class="activity-dot"><i data-lucide="${icons[log.action] || 'activity'}"></i></span><div class="activity-copy"><strong>${escapeHtml(log.userName)} · ${escapeHtml(log.action)}</strong><span>${escapeHtml(log.detail || 'Workspace activity')}</span></div><span class="activity-time">${timeAgo(log.at)}</span></div>`).join('') : '<div class="admin-user-empty">No activity has been recorded yet.</div>';
  refreshIcons();
}

function openPropertyModal(property = null) {
  const form = $('#property-admin-form');
  form.reset();
  $('#admin-property-id').value = property?.id || '';
  $('#property-modal-title').textContent = property ? 'Edit property' : 'Add a property';
  if (property) {
    $('#admin-title').value = property.title;
    $('#admin-city').value = property.city;
    $('#admin-locality').value = property.locality;
    $('#admin-type').value = property.type;
    $('#admin-price').value = property.price;
    $('#admin-rent').value = property.monthlyRent;
    $('#admin-area').value = property.area;
    $('#admin-maintenance').value = property.maintenance || 0;
    $('#admin-year').value = property.yearBuilt || new Date().getFullYear();
    $('#admin-bedrooms').value = property.bedrooms || 0;
    $('#admin-bathrooms').value = property.bathrooms || 0;
    $('#admin-status').value = property.status || 'Ready to move';
    $('#admin-appreciation').value = property.appreciation ?? 6;
    $('#admin-image').value = property.image || '';
    $('#admin-description').value = property.description || '';
  }
  $('#property-modal').classList.remove('hidden');
  refreshIcons();
}
function closeModal(id) { $(`#${id}`).classList.add('hidden'); }
async function saveAdminProperty(event) {
  event.preventDefault();
  const id = $('#admin-property-id').value;
  const payload = {
    title: $('#admin-title').value, city: $('#admin-city').value, locality: $('#admin-locality').value, type: $('#admin-type').value,
    price: Number($('#admin-price').value), monthlyRent: Number($('#admin-rent').value), area: Number($('#admin-area').value),
    maintenance: Number($('#admin-maintenance').value), yearBuilt: Number($('#admin-year').value), bedrooms: Number($('#admin-bedrooms').value), bathrooms: Number($('#admin-bathrooms').value),
    status: $('#admin-status').value, appreciation: Number($('#admin-appreciation').value), image: $('#admin-image').value, description: $('#admin-description').value
  };
  try {
    await api(id ? `/properties/${encodeURIComponent(id)}` : '/properties', { method: id ? 'PUT' : 'POST', body: payload });
    closeModal('property-modal');
    await loadProperties();
    setupCityFilter(); updateOverviewMetrics(); renderFeatured(); renderProperties(); renderSaved();
    await loadAdminOverview();
    toast(id ? 'Property updated.' : 'Property added to inventory.');
  } catch (error) { toast(error.message, 'error'); }
}
async function deleteProperty(id) {
  const property = state.properties.find(item => item.id === id);
  if (!property || !window.confirm(`Delete “${property.title}” from the marketplace? This cannot be undone.`)) return;
  try {
    await api(`/properties/${encodeURIComponent(id)}`, { method: 'DELETE' });
    state.compareIds = state.compareIds.filter(item => item !== id);
    await loadProperties(); await loadFavorites();
    setupCityFilter(); updateOverviewMetrics(); renderFeatured(); renderProperties(); renderSaved(); renderCompare();
    await loadAdminOverview();
    toast('Property deleted from inventory.');
  } catch (error) { toast(error.message, 'error'); }
}
async function toggleUserStatus(id, active) {
  try {
    await api(`/admin/users/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: { active: !active } });
    await loadAdminOverview();
    toast(!active ? 'User account enabled.' : 'User account disabled.');
  } catch (error) { toast(error.message, 'error'); }
}


async function loadIntegrations() {
  try {
    const response = await api('/integrations/status');
    state.integrations = response.providers || {};
    const setStatus = (id, configured, liveText = 'CONNECTED') => {
      const node = $(`#${id}`);
      if (!node) return;
      node.textContent = configured ? liveText : 'KEY REQUIRED';
      node.classList.toggle('status-live', Boolean(configured));
    };
    setStatus('api-status-local', true, 'LOCAL API');
    setStatus('api-status-rentcast', state.integrations.rentcast, 'CONNECTED');
    setStatus('api-status-unsplash', state.integrations.unsplash, 'CONNECTED');
    setStatus('api-status-geocode', state.integrations.geocoding, 'AVAILABLE');
    if (!state.integrations.rentcast) $('#rentcast-feed-status').textContent = 'Add RENTCAST_API_KEY to .env';
  } catch (error) {
    console.warn('Integration status unavailable:', error.message);
  }
}

function renderExternalListings(items) {
  const target = $('#external-api-results');
  if (!target) return;
  if (!items.length) {
    target.innerHTML = '';
    return;
  }
  target.innerHTML = items.map(item => `<article class="external-listing-card"><span class="overline">RENTCAST · EXTERNAL US LISTING</span><strong>${escapeHtml(item.title || item.address)}</strong><p>${escapeHtml(item.city)}, ${escapeHtml(item.state)} ${escapeHtml(item.zipCode || '')}</p><div class="external-price">${new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(Number(item.price)||0)}</div><div class="external-meta"><span>${escapeHtml(item.propertyType || 'Property')}</span><span>${item.bedrooms ?? '—'} beds</span><span>${Number(item.area||0).toLocaleString('en-US')} sq ft</span></div><p>Listed ${escapeHtml(item.listedDate ? new Date(item.listedDate).toLocaleDateString('en-US') : 'date not supplied')}</p></article>`).join('');
}

async function searchRentCast() {
  const city = $('#rentcast-city').value.trim();
  const stateCode = $('#rentcast-state').value.trim().toUpperCase();
  const status = $('#rentcast-feed-status');
  const button = $('#rentcast-search-button');
  if (!city || !/^[A-Z]{2}$/.test(stateCode)) return toast('Enter a US city and a two-letter state code.', 'error');
  button.disabled = true;
  status.textContent = 'Connecting to RentCast…';
  try {
    const response = await api(`/integrations/rentcast/sale?city=${encodeURIComponent(city)}&state=${encodeURIComponent(stateCode)}&limit=12`);
    state.externalListings = response.listings || [];
    renderExternalListings(state.externalListings);
    status.textContent = `${state.externalListings.length} external listings returned`;
    toast('External listings loaded. Prices are shown in USD.');
  } catch (error) {
    status.textContent = error.message;
    toast(error.message, 'error');
  } finally { button.disabled = false; }
}

async function searchUnsplash() {
  const query = $('#photo-query').value.trim() || 'modern architecture home';
  const target = $('#photo-api-results');
  const button = $('#photo-search-button');
  button.disabled = true;
  target.innerHTML = '<p class="lab-placeholder">Searching the photo library…</p>';
  try {
    const response = await api(`/integrations/unsplash/search?query=${encodeURIComponent(query)}&per_page=9`);
    const photos = response.photos || [];
    if (!photos.length) { target.innerHTML = '<p class="lab-placeholder">No photos were returned for that search.</p>'; return; }
    target.innerHTML = photos.map(photo => {
      const photoLink = `${photo.link}${String(photo.link).includes('?') ? '&' : '?'}utm_source=propertypilot&utm_medium=referral`;
      const creatorLink = `${photo.photographerUrl}${String(photo.photographerUrl).includes('?') ? '&' : '?'}utm_source=propertypilot&utm_medium=referral`;
      return `<div class="photo-result"><a href="${escapeHtml(photoLink)}" target="_blank" rel="noopener noreferrer"><img src="${escapeHtml(photo.image)}" alt="${escapeHtml(photo.alt || query)}" loading="lazy"></a><small>Photo by <a href="${escapeHtml(creatorLink)}" target="_blank" rel="noopener noreferrer">${escapeHtml(photo.credit || 'Unsplash photographer')}</a> · <a href="${escapeHtml(photoLink)}" target="_blank" rel="noopener noreferrer">Unsplash</a></small></div>`;
    }).join('');
  } catch (error) {
    target.innerHTML = `<p class="lab-placeholder">${escapeHtml(error.message)}</p>`;
    toast(error.message, 'error');
  } finally { button.disabled = false; }
}

async function searchGeocode() {
  const query = $('#geo-query').value.trim();
  const target = $('#geo-api-results');
  const button = $('#geo-search-button');
  if (query.length < 3) return toast('Enter at least three characters for a place search.', 'error');
  button.disabled = true;
  target.innerHTML = '<p class="lab-placeholder">Looking up the location…</p>';
  try {
    const response = await api(`/integrations/geocode?q=${encodeURIComponent(query)}`);
    const places = response.places || [];
    target.innerHTML = places.length ? places.map(place => `<div class="geo-result"><strong>${escapeHtml(place.name || place.displayName)}</strong><span>${escapeHtml(place.displayName)} · ${Number(place.lat).toFixed(4)}, ${Number(place.lon).toFixed(4)}</span></div>`).join('') : '<p class="lab-placeholder">No matching places found.</p>';
  } catch (error) {
    target.innerHTML = `<p class="lab-placeholder">${escapeHtml(error.message)}</p>`;
    toast(error.message, 'error');
  } finally { button.disabled = false; }
}

// Event wiring
$('#auth-switch-button').addEventListener('click', () => showAuth($('#register-form').classList.contains('hidden') ? 'register' : 'login'));
$('#login-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true;
  try { await signIn($('#login-email').value.trim(), $('#login-password').value); }
  catch (error) { toast(error.message, 'error'); }
  finally { button.disabled = false; }
});
$('#register-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true;
  try { await registerAccount($('#register-name').value.trim(), $('#register-email').value.trim(), $('#register-password').value); }
  catch (error) { toast(error.message, 'error'); }
  finally { button.disabled = false; }
});
$('#fill-admin').addEventListener('click', () => {
  $('#login-email').value = 'admin@propertypilot.local';
  $('#login-password').value = 'Admin@123';
  showAuth('login');
  $('#login-email').value = 'admin@propertypilot.local';
  $('#login-password').value = 'Admin@123';
});
$('#logout-button').addEventListener('click', logout);
$('#topbar-help').addEventListener('click', () => $('#help-modal').classList.remove('hidden'));
$('#mobile-menu').addEventListener('click', () => $('#sidebar').classList.add('open'));
$('#sidebar-close').addEventListener('click', () => $('#sidebar').classList.remove('open'));
$('#home-search-button').addEventListener('click', () => { $('#property-search').value = $('#home-search').value; $('#city-filter').value = $('#home-city-filter').value; $('#type-filter').value = $('#home-type-filter').value; renderProperties(); navigateTo('properties'); });
$('#home-search').addEventListener('keydown', event => { if (event.key === 'Enter') $('#home-search-button').click(); });
$('#rentcast-search-button').addEventListener('click', searchRentCast);
$('#photo-search-button').addEventListener('click', searchUnsplash);
$('#geo-search-button').addEventListener('click', searchGeocode);
$('#photo-query').addEventListener('keydown', event => { if (event.key === 'Enter') searchUnsplash(); });
$('#geo-query').addEventListener('keydown', event => { if (event.key === 'Enter') searchGeocode(); });
$('#property-search').addEventListener('input', renderProperties);
$('#city-filter').addEventListener('change', renderProperties);
$('#type-filter').addEventListener('change', renderProperties);
$('#sort-filter').addEventListener('change', renderProperties);
$('#clear-filters').addEventListener('click', () => { $('#property-search').value = ''; $('#city-filter').value = ''; $('#type-filter').value = ''; $('#sort-filter').value = 'recommended'; renderProperties(); });
$('#empty-clear').addEventListener('click', () => $('#clear-filters').click());
$('#clear-compare').addEventListener('click', () => { state.compareIds = []; renderCompare(); renderProperties(); renderFeatured(); });
$('#calculator-form').addEventListener('submit', event => { event.preventDefault(); runCalculation(readCalculatorInputs(), true); });
$('#admin-add-property').addEventListener('click', () => openPropertyModal());
$('#property-admin-form').addEventListener('submit', saveAdminProperty);
$('#property-modal').addEventListener('click', event => { if (event.target.id === 'property-modal') closeModal('property-modal'); });
$('#help-modal').addEventListener('click', event => { if (event.target.id === 'help-modal') closeModal('help-modal'); });
$$('[data-toggle-password]').forEach(button => button.addEventListener('click', () => {
  const input = $(`#${button.dataset.togglePassword}`);
  input.type = input.type === 'password' ? 'text' : 'password';
}));

document.addEventListener('click', event => {
  const pageButton = event.target.closest('[data-page]');
  if (pageButton) { navigateTo(pageButton.dataset.page); return; }
  const closeButton = event.target.closest('[data-close-modal]');
  if (closeButton) { closeModal(closeButton.dataset.closeModal); return; }
  const actionButton = event.target.closest('[data-action]');
  if (!actionButton) return;
  const { action, id } = actionButton.dataset;
  if (action === 'save') toggleFavorite(id).catch(error => toast(error.message, 'error'));
  if (action === 'compare') toggleCompare(id);
  if (action === 'edit-property') openPropertyModal(state.properties.find(property => property.id === id));
  if (action === 'delete-property') deleteProperty(id);
  if (action === 'toggle-user') toggleUserStatus(id, actionButton.dataset.active === 'true');
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    $$('.modal-backdrop').forEach(modal => modal.classList.add('hidden'));
    $('#sidebar').classList.remove('open');
  }
});

refreshIcons();
restoreSession();
