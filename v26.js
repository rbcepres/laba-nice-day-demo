/* LND v16.5.12 — modal containment, settings search, and safe page restoration */
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const normalize = value => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().replace(/\s+/g, ' ').trim();
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

  // Track independently-created modal surfaces so closing one never unlocks another.
  const watchBackdrop = node => {
    if (node?.classList?.contains('instruction-backdrop')) {
      instructionObserver.observe(node, { attributes: true, attributeFilter: ['class'] });
    }
  };
  const instructionObserver = new MutationObserver(() => window.syncModalScrollLock?.());
  $$('.instruction-backdrop').forEach(watchBackdrop);
  const surfaceObserver = new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes || []) {
      if (node.nodeType !== 1) continue;
      watchBackdrop(node);
      $$('.instruction-backdrop', node).forEach(watchBackdrop);
    }
    // Removed overlays must release the page lock even if they were removed
    // directly instead of being hidden through the normal dismissal handler.
    window.syncModalScrollLock?.();
  });
  surfaceObserver.observe(document.body, { childList: true, subtree: true });
  const auth = $('#authOverlay');
  if (auth) new MutationObserver(() => window.syncModalScrollLock?.()).observe(auth, { attributes: true, attributeFilter: ['style'] });
  const customEditor = $('#cwEditor');
  if (customEditor) new MutationObserver(() => window.syncModalScrollLock?.()).observe(customEditor, { attributes: true, attributeFilter: ['hidden'] });
  window.syncModalScrollLock?.();

  // Settings search indexes only categories/controls available to the active role.
  const search = $('#lndSettingsSearchInput');
  const results = $('#lndSettingsSearchResults');
  const categoryLabel = id => $(`[data-settings-tab="${CSS.escape(id)}"]`)?.textContent.trim() || id;
  const searchableCards = () => {
    const rows = [];
    for (const panel of $$('[data-settings-panel]')) {
      const category = panel.dataset.settingsPanel;
      const tab = $(`[data-settings-tab="${CSS.escape(category)}"]`);
      if (!tab || tab.hidden || getComputedStyle(tab).display === 'none') continue;
      const cards = $$('.card', panel);
      for (const card of cards) {
        let hidden = false;
        for (let node = card; node && node !== panel; node = node.parentElement) {
          if (node.hidden || node.style?.display === 'none' || getComputedStyle(node).display === 'none') { hidden = true; break; }
        }
        if (hidden) continue;
        const title = $('h3,h4', card)?.textContent.trim() || categoryLabel(category);
        const descriptions = $$('.section-desc,.settings-intro,.setting-help,[data-search-keywords]', card)
          .map(el => `${el.textContent} ${el.dataset.searchKeywords || ''}`).join(' ');
        const controls = $$('input[id],select[id],textarea[id]', card).filter(el => {
          if (el.type === 'hidden') return false;
          for (let node = el; node && node !== panel; node = node.parentElement) {
            if (node.hidden || node.style?.display === 'none' || getComputedStyle(node).display === 'none') return false;
          }
          return true;
        });
        if (!controls.length) {
          rows.push({ category, title, text: `${categoryLabel(category)} ${title} ${descriptions} ${card.dataset.searchKeywords || ''}`, target: card, control: null });
          continue;
        }
        for (const control of controls) {
          const label = $(`label[for="${CSS.escape(control.id)}"]`, card) || control.closest('label');
          const labelText = label?.textContent.trim() || control.getAttribute('aria-label') || control.id;
          const field = control.closest('.field,.settings-field,.setting-switch') || control.parentElement;
          const fieldHelp = field?.textContent || '';
          rows.push({
            category, title,
            text: `${categoryLabel(category)} ${title} ${labelText} ${fieldHelp} ${descriptions} ${control.id} ${control.name || ''} ${control.placeholder || ''} ${control.dataset.searchKeywords || ''}`,
            target: label || control, control
          });
        }
      }
    }
    return rows;
  };
  const synonyms = [
    [/cash received|tender|change/i, 'cash tender received amount change exact cash'],
    [/gcash|merchant qr/i, 'payment qr merchant code'],
    [/partial payment|payment/i, 'balance installment collection unpaid'],
    [/inventory|stock|reorder/i, 'supplies detergent fabcon low threshold replenishment'],
    [/print|receipt|label/i, 'printer bridge bluetooth paper'],
    [/workflow|preset|customer identification/i, 'sales recorder order management operating profile'],
    [/establishment|customer type/i, 'business customer organization']
  ];
  const drawResults = () => {
    if (!search || !results) return;
    const query = normalize(search.value);
    results.replaceChildren();
    if (!query) { results.hidden = true; return; }
    const matches = searchableCards().map(row => {
      const extra = synonyms.filter(([pattern]) => pattern.test(`${row.title} ${row.text}`)).map(([, words]) => words).join(' ');
      return { ...row, haystack: normalize(`${row.text} ${extra}`) };
    }).filter(row => row.haystack.includes(query)).slice(0, 16);
    if (!matches.length) {
      const empty = document.createElement('div'); empty.className = 'empty'; empty.textContent = 'No matching settings are available for this account.'; results.append(empty);
    } else for (const row of matches) {
      const button = document.createElement('button'); button.type = 'button'; button.setAttribute('role', 'option');
      const title = document.createElement('strong'); title.textContent = row.title;
      const detail = document.createElement('small'); detail.textContent = `${categoryLabel(row.category)} · ${row.target.matches?.('label') ? row.target.textContent.trim() : row.text.split(' ').slice(0, 14).join(' ')}`;
      button.append(title, detail);
      button.addEventListener('click', () => {
        window.showScreen?.('servicesAdmin');
        $(`[data-settings-tab="${CSS.escape(row.category)}"]`)?.click();
        requestAnimationFrame(() => {
          const target = row.target;
          if (!target?.isConnected) return;
          target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
          target.classList.add('lnd-setting-search-target');
          setTimeout(() => target.classList.remove('lnd-setting-search-target'), 1700);
          const focusTarget = row.control && !row.control.disabled ? row.control : target.matches?.('button,a,[tabindex]') ? target : null;
          focusTarget?.focus?.({ preventScroll: true });
        });
        results.hidden = true;
      });
      results.append(button);
    }
    results.hidden = false;
  };
  search?.addEventListener('input', drawResults);
  search?.addEventListener('keydown', event => { if (event.key === 'Escape') { results.hidden = true; search.blur(); } });
  document.addEventListener('pointerdown', event => { if (results && !event.target.closest('.lnd-settings-search')) results.hidden = true; });

  // Store only the screen id. Never serialize modal state, form drafts, or business data.
  const pageKey = 'lndCurrentScreen';
  const hasScreenAccess = screen => {
    const button = $(`#nav [data-screen="${CSS.escape(screen)}"]`);
    if (!button || button.hidden || getComputedStyle(button).display === 'none') return false;
    if (screen === 'servicesAdmin') return !!window.currentUser?.();
    if (screen === 'dashboard') return !!window.hasPermission?.('reports.view') && !state.session?.locked;
    if (screen === 'audit') return !!window.hasPermission?.('audit.view') && !state.session?.locked;
    if (screen === 'operations') return state.uiSettings?.operationsTracking === true;
    if (screen === 'inventory') return window.inventoryMode?.() !== 'disabled';
    return ['pos', 'orders', 'customers'].includes(screen);
  };
  const baseShowScreen = window.showScreen;
  if (typeof baseShowScreen === 'function') {
    window.showScreen = function (screen) {
      if (!hasScreenAccess(screen)) return false;
      baseShowScreen.call(this, screen);
      if ($(`#${CSS.escape(screen)}`)?.classList.contains('active')) {
        try { localStorage.setItem(pageKey, screen); } catch {}
        return true;
      }
      return false;
    };
  }
  const restorePage = () => {
    if (!window.currentUser?.() || state.session?.locked || (auth && getComputedStyle(auth).display !== 'none')) return false;
    const saved = localStorage.getItem(pageKey) || 'pos';
    const target = hasScreenAccess(saved) ? saved : 'pos';
    const restored = window.showScreen?.(target) === true;
    if (!restored) {
      window.showScreen?.('pos');
      try { localStorage.setItem(pageKey, 'pos'); } catch {}
    }
    return restored;
  };
  window.addEventListener('lnd:authenticated', restorePage);
  const nav = $('#nav');
  nav?.addEventListener('click', () => setTimeout(() => {
    const active = $('.screen.active')?.id;
    if (active && hasScreenAccess(active)) try { localStorage.setItem(pageKey, active); } catch {}
  }, 0), true);
  restorePage();

  // Keep inventory controls fixed while only the selected inventory list scrolls.
  const originalRenderInventory = window.renderInventory;
  const inventoryState = () => state.inventory || { products: [], movements: [], containers: [] };
  const stockOf = product => product.packagedModeManaged
    ? (Number(product.stockQty) || 0)
      + (product.packages || []).reduce((sum, pack) => sum + (Number(pack.sizeBase ?? pack.sizeMl) || 0) * (Number(pack.unopenedCount) || 0) + (Number(pack.openedRemainingMl ?? pack.openedQty) || 0), 0)
      + (inventoryState().containers || []).filter(container => container.productId === product.id).reduce((sum, container) => sum + (Number(container.qtyMl) || 0), 0)
    : product.unit === 'mL'
      ? (product.packages || []).reduce((sum, pack) => sum + (Number(pack.sizeMl) || 0) * (Number(pack.unopenedCount) || 0) + (Number(pack.openedRemainingMl) || 0), 0)
        + (inventoryState().containers || []).filter(container => container.productId === product.id).reduce((sum, container) => sum + (Number(container.qtyMl) || 0), 0)
      : Number(product.stockQty ?? product.stockPc ?? 0);
  const inventoryStatus = product => {
    const available = stockOf(product);
    if (!Number.isFinite(available) || available <= 0) return 'out';
    const low = Math.max(0, Number(product.reorderAt) || 0);
    const approaching = Math.max(0, Number(product.approachingLowAt) || 0);
    if (low > 0 && available <= low) return 'low';
    if (approaching > low && available <= approaching) return 'approaching';
    return 'sufficient';
  };
  const statusLabel = status => ({ sufficient: 'Sufficient', approaching: 'Approaching Low', low: 'Low', out: 'Out of Stock' })[status];
  const statusRank = status => ({ out: 0, low: 1, approaching: 2, sufficient: 3 })[status];
  const renderOrderSupplySummary = window.renderOrderSupplySummary;
  const updateOrderStockStatus = () => {
    const summary = $('#orderSupplySummary');
    if (!summary) return;
    let status = $('.v26-order-stock-status', summary.parentElement);
    if (!status) {
      status = document.createElement('small');
      status.className = 'v26-order-stock-status';
      status.setAttribute('role', 'status');
      summary.insertAdjacentElement('afterend', status);
    }
    const selected = new Map();
    const selectors = [
      ...$$('#orderConsumables select[data-load-det]').map(el => ['detergent', el.value, '🧴']),
      ...$$('#orderConsumables select[data-load-fab]').map(el => ['fabcon', el.value, '🫧'])
    ];
    if (!selectors.length) selectors.push(['detergent', 'shop', '🧴'], ['fabcon', 'shop', '🫧']);
    for (const [kind, selection, icon] of selectors) {
      const productId = selection === 'customer' ? null : selection === 'shop' ? inventoryState().defaults?.[kind] : selection;
      const product = inventoryState().products.find(item => item.id === productId);
      if (product) selected.set(product.id, { product, icon });
    }
    status.textContent = [...selected.values()].map(({ product, icon }) => {
      const total = stockOf(product);
      const base = `${icon} ${product.name}: ${statusLabel(inventoryStatus(product))} · Total ${total.toLocaleString()} ${product.unit || ''}`;
      if (inventoryState().mode !== 'packaged' || !product.preferredPackageId) return base;
      const preferred = (product.packages || []).find(pack => pack.id === product.preferredPackageId);
      if (!preferred) return `${base} · Preferred packaging needs owner review`;
      const count = Number(preferred.unopenedCount) || 0;
      const opened = Number(preferred.openedRemainingMl ?? preferred.openedQty) || 0;
      const amount = `${preferred.label || 'Preferred package'} · ${count} unopened${opened > 0 ? ` · ${opened.toLocaleString()} ${product.unit} opened` : ''}`;
      if (count > 0 || opened > 0) return `${base} · Preferred ${amount}`;
      const alternative = (product.packages || []).find(pack => pack.id !== preferred.id && Number(pack.unopenedCount) > 0);
      return `${base} · Preferred unavailable${alternative ? ` · Alternative ${alternative.label || 'package'}: ${alternative.unopenedCount} available` : ' · Other stock remains'}`;
    }).join(' · ');
    status.hidden = !status.textContent;
  };
  if (typeof renderOrderSupplySummary === 'function') {
    window.renderOrderSupplySummary = function (...args) {
      const result = renderOrderSupplySummary.apply(this, args);
      updateOrderStockStatus();
      return result;
    };
  }
  // renderCart calls its lexical function declaration, so the window wrapper
  // above is not reached on the primary New Order path. Observe the visible
  // summary itself to keep stock awareness synchronized with those renders.
  const orderSupplySummary = $('#orderSupplySummary');
  if (orderSupplySummary) {
    new MutationObserver(updateOrderStockStatus).observe(orderSupplySummary, { childList: true, characterData: true, subtree: true });
    updateOrderStockStatus();
  }
  const inventoryRows = () => $$('#invStockPanel > .m4-basic-row, #invStockPanel > .inv-product');
  const historyTabsBound = new WeakSet();
  const selectedProductForRow = row => {
    const id = row.dataset.v26ProductId;
    return inventoryState().products.find(product => product.id === id);
  };
  const categoryOf = product => ['detergent', 'fabcon'].includes(product.type) ? product.type : (product.categoryLabel || 'custom');
  let inventoryFilter = { query: '', category: 'all', status: 'all', sort: 'name-asc' };
  const sortLabels = { 'name-asc': 'Name ↑', 'name-desc': 'Name ↓', 'category-asc': 'Category ↑', status: 'Stock status' };
  const ensureInventoryControls = () => {
    const screen = $('#inventory');
    const tabs = $('.inventory-tabs', screen);
    if (!screen || !tabs) return null;
    let controls = $('#v26InventoryControls');
    if (!controls) {
      controls = document.createElement('div');
      controls.id = 'v26InventoryControls';
      controls.className = 'v26-inventory-controls';
      controls.innerHTML = `
        <div class="v26-inventory-summary" role="group" aria-label="Inventory stock status filters">
          <button type="button" data-inv-status="all" aria-pressed="true">All <b data-inv-count="all">0</b></button>
          <button type="button" data-inv-status="approaching" aria-pressed="false">Approaching Low <b data-inv-count="approaching">0</b></button>
          <button type="button" data-inv-status="low" aria-pressed="false">Low <b data-inv-count="low">0</b></button>
          <button type="button" data-inv-status="out" aria-pressed="false">Out of Stock <b data-inv-count="out">0</b></button>
        </div>
        <div class="v26-inventory-tools">
          <label class="v26-inventory-search">Search stock <input id="v26InventorySearch" type="search" autocomplete="off" placeholder="Product or category"></label>
          <label>Type <select id="v26InventoryCategory"><option value="all">All types</option></select></label>
          <div class="v26-sort-wrap"><button type="button" class="secondary" id="v26InventorySort" aria-label="Choose inventory sort" aria-expanded="false">⇅ <span>Name ↑</span></button><div class="v26-sort-menu" id="v26InventorySortMenu" hidden role="menu"><button type="button" role="menuitem" data-inv-sort="name-asc">Name ↑</button><button type="button" role="menuitem" data-inv-sort="name-desc">Name ↓</button><button type="button" role="menuitem" data-inv-sort="category-asc">Category ↑</button><button type="button" role="menuitem" data-inv-sort="status">Stock status</button></div></div>
        </div>`;
      tabs.before(controls);
      $('#v26InventorySearch', controls).addEventListener('input', event => { inventoryFilter.query = normalize(event.target.value); applyInventoryList(); });
      $('#v26InventoryCategory', controls).addEventListener('change', event => { inventoryFilter.category = event.target.value; applyInventoryList(); });
      controls.addEventListener('click', event => {
        const status = event.target.closest('[data-inv-status]');
        if (status) {
          inventoryFilter.status = status.dataset.invStatus;
          controls.querySelectorAll('[data-inv-status]').forEach(button => button.setAttribute('aria-pressed', String(button === status)));
          applyInventoryList();
          return;
        }
        if (event.target.closest('#v26InventorySort')) {
          const menu = $('#v26InventorySortMenu', controls);
          menu.hidden = !menu.hidden;
          $('#v26InventorySort', controls).setAttribute('aria-expanded', String(!menu.hidden));
        }
        const sortOption = event.target.closest('[data-inv-sort]');
        if (sortOption) {
          inventoryFilter.sort = sortOption.dataset.invSort;
          $('#v26InventorySortMenu', controls).hidden = true;
          $('#v26InventorySort', controls).setAttribute('aria-expanded', 'false');
          $('#v26InventorySort span', controls).textContent = sortLabels[inventoryFilter.sort];
          applyInventoryList();
        }
      });
      const inventoryTabs = $('.inventory-tabs', screen);
      inventoryTabs?.addEventListener('click', event => {
        const tab = event.target.closest('[data-invtab]');
        if (!tab) return;
        const stockPanel = $('#invStockPanel', screen), containersPanel = $('#invContainersPanel', screen), movementsPanel = $('#invMovementsPanel', screen);
        if (tab.dataset.invtab === 'movements') {
          if (!(window.hasPermission?.('inventory.configure') || window.hasPermission?.('inventory.adjust'))) {
            event.preventDefault(); event.stopImmediatePropagation();
            window.toast?.('Stock History is available to the owner and authorized managers.'); return;
          }
          event.preventDefault(); event.stopImmediatePropagation();
          $$('.inventory-tabs [data-invtab]', screen).forEach(button => button.classList.toggle('active', button === tab));
          stockPanel.hidden = true; containersPanel.hidden = true; movementsPanel.hidden = false;
          stockPanel.style.setProperty('display', 'none', 'important'); containersPanel.style.setProperty('display', 'none', 'important'); movementsPanel.style.setProperty('display', 'block', 'important');
          controls.hidden = true; renderStockHistory(); return;
        }
        stockPanel.hidden = tab.dataset.invtab !== 'stock';
        containersPanel.hidden = tab.dataset.invtab !== 'containers';
        movementsPanel.hidden = true;
        stockPanel.style.removeProperty('display'); containersPanel.style.removeProperty('display'); movementsPanel.style.removeProperty('display');
        if (tab.dataset.invtab === 'stock') stockPanel.style.setProperty('display', 'grid', 'important');
        requestAnimationFrame(updateInventoryView);
      }, true);
      const historyTab = $('[data-invtab="movements"]', screen);
      if (historyTab) {
        historyTab.textContent = 'Stock History';
        historyTab.setAttribute('aria-label', 'Open Stock History');
      }
      const legacyFilters = $('#v24InventoryFilters', screen);
      if (legacyFilters) legacyFilters.hidden = true;
    }
    return controls;
  };
  function applyInventoryList() {
    const controls = $('#v26InventoryControls');
    const panel = $('#invStockPanel');
    if (!controls || !panel) return;
    const products = inventoryState().products.filter(product => !product.archived);
    const counts = { all: products.length, approaching: 0, low: 0, out: 0 };
    products.forEach(product => { const status = inventoryStatus(product); if (status !== 'sufficient') counts[status]++; });
    Object.entries(counts).forEach(([key, count]) => { const target = $(`[data-inv-count="${key}"]`, controls); if (target) target.textContent = String(count); });
    const categories = [...new Set(products.map(categoryOf))].sort((a, b) => a.localeCompare(b));
    const categorySelect = $('#v26InventoryCategory', controls);
    if (categorySelect) {
      const prior = inventoryFilter.category;
      categorySelect.replaceChildren(new Option('All types', 'all'), ...categories.map(value => new Option(value === 'detergent' ? 'Detergent' : value === 'fabcon' ? 'Fabcon' : value, value)));
      categorySelect.value = categories.includes(prior) ? prior : 'all';
      inventoryFilter.category = categorySelect.value;
    }
    const rows = inventoryRows();
    rows.forEach(row => {
      const product = selectedProductForRow(row);
      if (!product) { row.hidden = false; return; }
      const status = inventoryStatus(product);
      const matches = (!inventoryFilter.query || normalize(`${product.name} ${categoryOf(product)} ${product.categoryLabel || ''}`).includes(inventoryFilter.query))
        && (inventoryFilter.category === 'all' || categoryOf(product) === inventoryFilter.category)
        && (inventoryFilter.status === 'all' || status === inventoryFilter.status);
      row.hidden = !matches;
      let badge = $('.v26-stock-indicator', row);
      if (!badge) {
        badge = row.querySelector('.v24-stock-status span');
        if (badge) badge.classList.add('v26-stock-indicator');
        else { badge = document.createElement('span'); badge.className = 'v26-stock-indicator'; (row.querySelector('.m4-basic-row>div, .inv-product-head>div') || row).append(badge); }
      }
      badge.className = `v26-stock-indicator v26-status-${status}`;
      badge.textContent = statusLabel(status);
      badge.setAttribute('aria-label', `Stock status: ${statusLabel(status)}`);
      const thresholdDetail = $('.v24-stock-status small', row);
      if (thresholdDetail) {
        const low = Math.max(0, Number(product.reorderAt) || 0);
        const approaching = Math.max(0, Number(product.approachingLowAt) || 0);
        thresholdDetail.textContent = `${low ? `Low at ${low} ${product.unit || ''}` : 'Low threshold not set'}${approaching > low ? ` · Approaching Low at ${approaching} ${product.unit || ''}` : ''}`;
      }
      row.dataset.v26SortName = normalize(product.name);
      row.dataset.v26SortCategory = normalize(categoryOf(product));
      row.dataset.v26SortStatus = String(statusRank(status)).padStart(2, '0');
    });
    const sortKey = inventoryFilter.sort === 'name-desc' ? 'v26SortName' : inventoryFilter.sort === 'category-asc' ? 'v26SortCategory' : inventoryFilter.sort === 'status' ? 'v26SortStatus' : 'v26SortName';
    const sorted = rows.slice().sort((a, b) => {
      const comparison = (a.dataset[sortKey] || '').localeCompare(b.dataset[sortKey] || '');
      return inventoryFilter.sort === 'name-desc' ? -comparison : comparison;
    });
    sorted.forEach(row => panel.append(row));
    $('#v26InventorySort span', controls).textContent = sortLabels[inventoryFilter.sort];
    controls.querySelectorAll('[data-inv-status]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.invStatus === inventoryFilter.status)));
  }
  function updateInventoryView() {
    const controls = $('#v26InventoryControls');
    if (!controls) return;
    const history = $('.inventory-tabs [data-invtab="movements"]')?.classList.contains('active');
    controls.hidden = !!history;
    const containerTab = $('.inventory-tabs [data-invtab="containers"]');
    if (containerTab?.classList.contains('active')) controls.hidden = true;
    if (!history && !containerTab?.classList.contains('active')) applyInventoryList();
  }
  function renderStockHistory() {
    const panel = $('#invMovementsPanel');
    if (!panel || !$('.inventory-tabs [data-invtab="movements"]')?.classList.contains('active')) return;
    if (!(window.hasPermission?.('inventory.configure') || window.hasPermission?.('inventory.adjust'))) {
      panel.innerHTML = '<p class="notice">Stock History is available to the owner and authorized managers.</p>'; return;
    }
    let filters = $('.v26-history-filters', panel);
    if (!filters) {
      filters = document.createElement('div'); filters.className = 'v26-history-filters';
      filters.innerHTML = '<label>Product <select data-history-product><option value="all">All products</option></select></label><label>Movement <select data-history-kind><option value="all">All movements</option></select></label><label>From <input data-history-from type="date"></label><label>To <input data-history-to type="date"></label>';
      panel.replaceChildren(filters, Object.assign(document.createElement('div'), { className: 'v26-history-list' }));
      filters.addEventListener('change', renderStockHistory);
    }
    const products = inventoryState().products;
    const productSelect = $('[data-history-product]', filters), priorProduct = productSelect.value;
    productSelect.replaceChildren(new Option('All products', 'all'), ...products.map(product => new Option(product.name, product.id)));
    if ([...productSelect.options].some(option => option.value === priorProduct)) productSelect.value = priorProduct;
    const movements = inventoryState().movements || [];
    const kinds = [...new Set(movements.map(movement => movement.kind || 'movement'))].sort();
    const kindSelect = $('[data-history-kind]', filters), priorKind = kindSelect.value;
    kindSelect.replaceChildren(new Option('All movements', 'all'), ...kinds.map(kind => new Option(kind.replaceAll('_', ' '), kind)));
    if ([...kindSelect.options].some(option => option.value === priorKind)) kindSelect.value = priorKind;
    const from = $('[data-history-from]', filters).value, to = $('[data-history-to]', filters).value;
    const start = from ? new Date(`${from}T00:00:00`).getTime() : -Infinity;
    const end = to ? new Date(`${to}T23:59:59.999`).getTime() : Infinity;
    const filtered = movements.filter(movement => (productSelect.value === 'all' || movement.productId === productSelect.value)
      && (kindSelect.value === 'all' || (movement.kind || 'movement') === kindSelect.value)
      && Number(movement.ts || 0) >= start && Number(movement.ts || 0) <= end);
    const list = $('.v26-history-list', panel);
    list.innerHTML = filtered.map(movement => {
      const product = products.find(item => item.id === movement.productId);
      const unit = product?.unit || '';
      const packageOpen = /package.?open/i.test(movement.kind || '');
      const qty = packageOpen ? 'Transfer · no net stock change' : `${Number(movement.qty) > 0 ? '+' : ''}${movement.qty ?? '—'} ${unit}`;
      const related = movement.transactionId ? ` · Order #${movement.transactionId}` : movement.loadId ? ` · Load #${movement.loadId}` : '';
      const beforeAfter = movement.before && movement.after ? `<small class="v26-history-detail">Before: ${escapeHtml(JSON.stringify(movement.before))}<br>After: ${escapeHtml(JSON.stringify(movement.after))}</small>` : '';
      const transfer = packageOpen && movement.transferredQuantity != null ? ` · Opened ${movement.transferredQuantity} ${unit}` : '';
      return `<article class="v26-history-row"><time>${movement.ts ? new Date(movement.ts).toLocaleString() : 'Date unavailable'}</time><b>${String(product?.name || movement.productId || 'Inventory').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]))}</b><span>${String(movement.kind || 'Movement').replaceAll('_', ' ')} · ${qty}${transfer}${related}</span><small>${String(movement.reason || movement.notes || 'No reason recorded')} · ${String(movement.actor || 'User unavailable')}</small>${beforeAfter}</article>`;
    }).join('') || '<p class="empty">No stock movements match these filters.</p>';
  }
  if (typeof originalRenderInventory === 'function') {
    window.renderInventory = function (...args) {
      const result = originalRenderInventory.apply(this, args);
      const controls = ensureInventoryControls();
      const historyTab = $('[data-invtab="movements"]');
      if (historyTab) {
        historyTab.textContent = 'Stock History';
        historyTab.hidden = !(window.hasPermission?.('inventory.configure') || window.hasPermission?.('inventory.adjust'));
        historyTab.onclick = event => {
          event.preventDefault(); event.stopImmediatePropagation();
          if (!(window.hasPermission?.('inventory.configure') || window.hasPermission?.('inventory.adjust'))) return;
          $$('.inventory-tabs [data-invtab]', screen).forEach(button => button.classList.toggle('active', button === historyTab));
          $('#invStockPanel', screen).hidden = true; $('#invContainersPanel', screen).hidden = true; $('#invMovementsPanel', screen).hidden = false;
          $('#invStockPanel', screen).style.setProperty('display', 'none', 'important');
          $('#invContainersPanel', screen).style.setProperty('display', 'none', 'important');
          $('#invMovementsPanel', screen).style.setProperty('display', 'block', 'important');
          controls.hidden = true; renderStockHistory();
        };
        if (!historyTabsBound.has(historyTab)) {
          historyTabsBound.add(historyTab);
          historyTab.addEventListener('click', event => {
          event.preventDefault();
          event.stopImmediatePropagation();
          if (!(window.hasPermission?.('inventory.configure') || window.hasPermission?.('inventory.adjust'))) return;
          $$('.inventory-tabs [data-invtab]', screen).forEach(button => button.classList.toggle('active', button === historyTab));
          $('#invStockPanel', screen).hidden = true;
          $('#invContainersPanel', screen).hidden = true;
          $('#invMovementsPanel', screen).hidden = false;
          $('#invStockPanel', screen).style.setProperty('display', 'none', 'important');
          $('#invContainersPanel', screen).style.setProperty('display', 'none', 'important');
          $('#invMovementsPanel', screen).style.setProperty('display', 'block', 'important');
          controls.hidden = true;
          renderStockHistory();
          }, true);
        }
      }
      const rows = inventoryRows();
      rows.forEach((row, index) => {
        const action = row.querySelector('[data-m4-receive],[data-inv-receive]');
        const actionId = action?.dataset.m4Receive || action?.dataset.invReceive;
        const product = actionId
          ? inventoryState().products.find(item => item.id === actionId)
          : inventoryState().products.find(item => item.id === row.dataset.v24ProductId)
            || inventoryState().products.filter(item => window.inventoryMode?.() !== 'basic' || !item.archived)[index];
        if (product) row.dataset.v26ProductId = product.id;
      });
      updateInventoryView();
      renderStockHistory();
      return result;
    };
  }
  // Capture history-tab clicks at the document root so later legacy onclick
  // assignments cannot override the separate Stock History view.
  document.addEventListener('click', event => {
    const eventElement = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
    const tab = eventElement?.closest('[data-invtab="movements"]');
    if (!tab || !tab.closest('#inventory')) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (!(window.hasPermission?.('inventory.configure') || window.hasPermission?.('inventory.adjust'))) {
      window.toast?.('Stock History is available to the owner and authorized managers.'); return;
    }
    queueMicrotask(() => {
      const screen = $('#inventory');
      $$('.inventory-tabs [data-invtab]', screen).forEach(button => button.classList.toggle('active', button === tab));
      $('#invStockPanel', screen).hidden = true;
      $('#invContainersPanel', screen).hidden = true;
      $('#invMovementsPanel', screen).hidden = false;
      $('#invStockPanel', screen).style.setProperty('display', 'none', 'important');
      $('#invContainersPanel', screen).style.setProperty('display', 'none', 'important');
      $('#invMovementsPanel', screen).style.setProperty('display', 'block', 'important');
      $('#v26InventoryControls')?.setAttribute('hidden', '');
      renderStockHistory();
    });
  }, true);
})();
