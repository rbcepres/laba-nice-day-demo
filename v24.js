(function () {
  "use strict";

  const VERSION = window.LND_RELEASE_CONFIG?.candidateId || "v16.5.13";
  window.__lndCandidateVersion = VERSION;
  const esc = value => String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const normalizeName = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toLocaleLowerCase();
  const phoneKey = value => {
    const raw = String(value || "").trim().toLocaleLowerCase();
    return raw.replace(/\D/g, "") || raw;
  };
  const productList = () => [...(state.inventory?.items || []), ...(state.inventory?.products || [])].filter((p, i, a) => p && a.findIndex(x => x.id === p.id) === i);
  function shortSupplyName(value) {
    let name = String(value || "").trim();
    name = name.replace(/\s+(?:liquid\s+)?detergent$/i, "").replace(/\s+fabric\s+conditioner$/i, "").replace(/\s+fabcon$/i, "").trim();
    const words = name.split(/\s+/).filter(Boolean);
    return words.length > 2 ? words.slice(0, 2).join(" ") : name;
  }
  function supplyValue(kind, selected) {
    if (selected === "customer") return "Customer";
    if (selected === "none") return "None";
    const id = selected === "shop" ? state.inventory?.defaults?.[kind] : selected;
    const item = productList().find(p => p.id === id);
    return shortSupplyName(item?.name || (id ? (window.supplyName?.(id) || id) : "Shop standard"));
  }
  function compactSummary() {
    const el = document.getElementById("orderSupplySummary");
    if (!el || typeof eligibleSupplyRefs !== "function") return;
    const refs = eligibleSupplyRefs();
    if (!refs.length) {
      el.textContent = "No selected loads require consumables";
      return;
    }
    refs.forEach(x => ensureCartOptions(x.sid, cart[x.sid] || 0));
    const groups = [];
    refs.forEach((ref, index) => {
      const opt = cartOptions[ref.sid]?.[ref.index] || {};
      const needs = serviceSupplyNeeds(ref.svc);
      const det = needs.detergent ? (opt.detergent || "shop") : "";
      const fab = needs.fabcon ? (opt.fabcon || "shop") : "";
      const key = det + "|" + fab;
      let group = groups.find(g => g.key === key);
      if (!group) { group = { key, det, fab, indices: [] }; groups.push(group); }
      group.indices.push(index);
    });
    const supplyText = (g, type) => {
      const selected = type === "detergent" ? g.det : g.fab;
      return selected ? (type === "detergent" ? "🧴 " : "🌸 ") + supplyValue(type, selected) : "";
    };
    el.innerHTML = groups.map(g => {
      const label = g.indices.length === refs.length ? "All Loads:" : g.indices.length === 1 ? refs[g.indices[0]].label + ":" : "Loads " + g.indices.map(i => i + 1).join(", ") + ":";
      const values = [supplyText(g, "detergent"), supplyText(g, "fabcon")].filter(Boolean);
      return '<span class="v24-supply-group"><b>' + esc(label) + '</b>' + (values.length ? values.map(value => '<span class="v24-supply-value">' + esc(value) + '</span>').join("") : '<span>No consumables</span>') + "</span>";
    }).join("");
  }
  function compactCartLabels() {
    document.querySelectorAll("#cart .cart-load-option").forEach(box => {
      box.querySelectorAll("div").forEach(line => {
        let text = line.textContent;
        productList().forEach(p => {
          if (!p.name) return;
          const icon = p.type === "detergent" ? "🧴 " : p.type === "fabcon" ? "🌸 " : "";
          text = text.split(String(p.name)).join(icon + shortSupplyName(p.name));
        });
        line.textContent = text.replace(/^All loads:/i, "All Loads:");
      });
    });
  }
  const baseRenderCart = window.renderCart;
  if (typeof baseRenderCart === "function") {
    window.renderCart = function () {
      const result = baseRenderCart.apply(this, arguments);
      compactSummary();
      compactCartLabels();
      return result;
    };
  }
  window.renderOrderSupplySummary = compactSummary;

  function ensureUiDefaults() {
    if (!state.uiSettings || typeof state.uiSettings !== "object") state.uiSettings = {};
    if (!["zero", "exact"].includes(state.uiSettings.defaultCashReceived)) {
      state.uiSettings.defaultCashReceived = "zero";
      try { localStorage.setItem("lndPublicDemo", JSON.stringify(state)); } catch (error) { console.warn("Cash Received default could not be persisted", error); }
    }
  }
  ensureUiDefaults();
  let tenderManuallyEdited = false;
  function exactDefaultForMethod(method) {
    ensureUiDefaults();
    return method === "Cash"
      ? state.uiSettings.defaultCashReceived === "exact"
      : state.uiSettings.defaultPaymentAmount === "exact";
  }
  const baseResetPayment = window.resetOrderPaymentDefaults;
  if (typeof baseResetPayment === "function") {
    window.resetOrderPaymentDefaults = function () {
      tenderManuallyEdited = false;
      const result = baseResetPayment.apply(this, arguments);
      orderPaymentAuto = exactDefaultForMethod(document.getElementById("payment")?.value || "Cash");
      if (orderPaymentAuto) syncOrderPayment(orderPreviewTotal || 0);
      return result;
    };
  }
  const cashAmount = document.getElementById("paymentAmount");
  cashAmount?.addEventListener("input", () => { tenderManuallyEdited = true; });
  document.querySelectorAll("#orderCashQuick [data-order-cash], #orderCashQuick button").forEach(button => button.addEventListener("click", () => { tenderManuallyEdited = true; }));
  document.getElementById("useExactPayment")?.addEventListener("click", () => { tenderManuallyEdited = false; });
  const paymentMethod = document.getElementById("payment");
  if (paymentMethod) {
    const priorChange = paymentMethod.onchange;
    paymentMethod.onchange = function (event) {
      const result = typeof priorChange === "function" ? priorChange.call(this, event) : undefined;
      if (!tenderManuallyEdited) {
        orderPaymentAuto = exactDefaultForMethod(paymentMethod.value);
        const input = document.getElementById("paymentAmount");
        if (!orderPaymentAuto && paymentMethod.value === "Cash" && input) input.value = "0";
        window.syncOrderPayment?.(window.orderPreviewTotal || 0);
        if (typeof syncOrderPayment === "function") syncOrderPayment(orderPreviewTotal || 0);
      }
      return result;
    };
  }
  function addPaymentSetting() {
    const panel = document.querySelector('[data-settings-panel="payments"]');
    if (!panel) return;
    const existing = document.getElementById("v24DefaultCashReceived");
    if (existing) {
      ensureUiDefaults();
      existing.value = state.uiSettings.defaultCashReceived;
      existing.disabled = !(window.currentUser?.() && ["owner", "sysadmin"].includes(window.currentUser().role));
      return;
    }
    const card = panel.querySelector(".card");
    if (!card) return;
    const field = document.createElement("div");
    field.className = "field settings-field v24-cash-default";
    field.innerHTML = '<label for="v24DefaultCashReceived">Initial Cash Received for New Order</label><select id="v24DefaultCashReceived"><option value="zero">Zero — no payment recorded</option><option value="exact">Exact amount due</option></select><small class="setting-help">This only prefills the field. A Cash payment is recorded only when you confirm the order.</small>';
    card.append(field);
    const select = field.querySelector("select");
    ensureUiDefaults();
    select.value = state.uiSettings.defaultCashReceived;
    select.disabled = !(window.currentUser?.() && ["owner", "sysadmin"].includes(window.currentUser().role));
    select.onchange = () => {
      if (!(window.currentUser?.() && ["owner", "sysadmin"].includes(window.currentUser().role))) {
        select.value = state.uiSettings.defaultCashReceived;
        return window.toast?.("Owner or Sys Admin access required");
      }
      const before = state.uiSettings.defaultCashReceived;
      state.uiSettings.defaultCashReceived = select.value;
      window.audit?.("CASH_RECEIVED_DEFAULT_CHANGED", "system", "payments", "Initial Cash Received " + before + " → " + select.value);
      window.save?.();
      try { localStorage.setItem("lndPublicDemo", JSON.stringify(state)); } catch (error) { console.warn("Cash Received setting could not be persisted", error); }
      if (!window.hasOrderDraft?.()) window.resetOrderPaymentDefaults?.();
      window.toast?.("Initial Cash Received preference saved");
    };
  }
  const baseRenderPaymentSettings = window.renderPaymentSettings;
  window.renderPaymentSettings = function () {
    const result = typeof baseRenderPaymentSettings === "function" ? baseRenderPaymentSettings.apply(this, arguments) : undefined;
    addPaymentSetting();
    return result;
  };
  addPaymentSetting();

  const QR_DB = "lndMerchantGcashQrV1";
  const QR_KEY = "merchant-gcash-qr";
  let merchantQrUrl = null;
  let merchantQrLoad = null;
  function openMerchantQrDb() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(QR_DB, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains("images")) request.result.createObjectStore("images", { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  async function readMerchantQr() {
    const db = await openMerchantQrDb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction("images", "readonly");
        const request = tx.objectStore("images").get(QR_KEY);
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);
      });
    } finally { db.close(); }
  }
  async function ensureMerchantQr() {
    if (merchantQrUrl) return merchantQrUrl;
    if (merchantQrLoad) return merchantQrLoad;
    merchantQrLoad = readMerchantQr().then(record => {
      if (record?.blob instanceof Blob && record.blob.size) merchantQrUrl = URL.createObjectURL(record.blob);
      return merchantQrUrl;
    }).catch(error => { console.warn("Merchant GCash QR unavailable", error); return null; }).finally(() => { merchantQrLoad = null; });
    return merchantQrLoad;
  }
  async function saveMerchantQr(file) {
    if (!file || !["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw new Error("Choose a PNG, JPEG, or WebP image.");
    if (file.size > 10 * 1024 * 1024) throw new Error("The QR image must be 10 MB or smaller.");
    const db = await openMerchantQrDb();
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction("images", "readwrite");
        tx.objectStore("images").put({ id: QR_KEY, blob: file, mimeType: file.type, updatedAt: Date.now() });
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error("Image save was cancelled."));
      });
    } finally { db.close(); }
    if (merchantQrUrl) URL.revokeObjectURL(merchantQrUrl);
    merchantQrUrl = URL.createObjectURL(file);
  }
  async function removeMerchantQr() {
    const db = await openMerchantQrDb();
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction("images", "readwrite");
        tx.objectStore("images").delete(QR_KEY);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
    } finally { db.close(); }
    if (merchantQrUrl) URL.revokeObjectURL(merchantQrUrl);
    merchantQrUrl = null;
  }
  function renderQrSettings() {
    const card = document.getElementById("v24MerchantQrSettings");
    if (!card) return;
    const canEdit = !!(window.currentUser?.() && ["owner", "sysadmin"].includes(window.currentUser().role));
    card.hidden = !canEdit;
    const image = card.querySelector("#v24MerchantQrPreview");
    const remove = card.querySelector("#v24MerchantQrRemove");
    const status = card.querySelector("#v24MerchantQrStatus");
    const upload = card.querySelector("#v24MerchantQrFile");
    if (upload) upload.disabled = !canEdit;
    ensureMerchantQr().then(url => {
      if (!image || !status) return;
      image.hidden = !url;
      image.src = url || "";
      remove.hidden = !url;
      status.textContent = url ? "Merchant QR saved on this device and available offline. It is not included in the JSON backup." : "No merchant QR configured. The GCash payment screen will show the demo placeholder.";
    });
  }
  function addQrSettingsCard() {
    const panel = document.querySelector('[data-settings-panel="payments"]');
    if (!panel || document.getElementById("v24MerchantQrSettings")) return;
    const card = document.createElement("div");
    card.id = "v24MerchantQrSettings";
    card.className = "card section v24-merchant-qr-settings";
    card.hidden = true;
    card.innerHTML = '<h3>Merchant GCash QR</h3><p class="section-desc">Attendants can display this image during GCash payments. Only an owner or system administrator can change it.</p><input id="v24MerchantQrFile" type="file" accept="image/png,image/jpeg,image/webp" hidden><div class="v24-qr-preview-wrap"><img id="v24MerchantQrPreview" class="v24-zoomable" alt="Merchant GCash QR" hidden><span id="v24MerchantQrEmpty">No QR image saved</span></div><p id="v24MerchantQrStatus" class="section-desc" role="status"></p><div class="actions"><button type="button" class="secondary" id="v24MerchantQrUpload">Upload / Replace QR</button><button type="button" class="secondary danger" id="v24MerchantQrRemove" hidden>Remove QR</button></div>';
    panel.append(card);
    const input = card.querySelector("#v24MerchantQrFile");
    const image = card.querySelector("#v24MerchantQrPreview");
    const empty = card.querySelector("#v24MerchantQrEmpty");
    card.querySelector("#v24MerchantQrUpload").onclick = () => {
      if (!(window.currentUser?.() && ["owner", "sysadmin"].includes(window.currentUser().role))) return window.toast?.("Owner or Sys Admin access required");
      input.click();
    };
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        await saveMerchantQr(file);
        renderQrSettings();
        window.audit?.("MERCHANT_GCASH_QR_CHANGED", "system", "payments", "Merchant GCash QR uploaded or replaced");
        window.save?.();
        window.toast?.("Merchant GCash QR saved for offline use");
      } catch (error) {
        window.toast?.(error.message || "Merchant GCash QR could not be saved");
      } finally { input.value = ""; }
    };
    card.querySelector("#v24MerchantQrRemove").onclick = async () => {
      if (!(window.currentUser?.() && ["owner", "sysadmin"].includes(window.currentUser().role))) return window.toast?.("Owner or Sys Admin access required");
      const prompt = window.openModal('<div class="instruction-kicker">REMOVE QR</div><h2>Remove merchant GCash QR?</h2><p>Attendants will no longer see the configured merchant image.</p><div class="actions"><button class="danger" id="v24QrRemoveConfirm">Remove QR</button><button class="secondary" id="v24QrRemoveCancel">Keep QR</button></div>');
      setTimeout(() => {
        document.getElementById("v24QrRemoveConfirm")?.addEventListener("click", () => window.closeModal(true));
        document.getElementById("v24QrRemoveCancel")?.addEventListener("click", () => window.closeModal(false));
      }, 0);
      if (!await prompt) return;
      try {
        await removeMerchantQr();
        renderQrSettings();
        window.audit?.("MERCHANT_GCASH_QR_CHANGED", "system", "payments", "Merchant GCash QR removed");
        window.save?.();
        window.toast?.("Merchant GCash QR removed");
      } catch (error) { window.toast?.("Merchant QR could not be removed"); }
    };
    image.onclick = () => {
      if (!merchantQrUrl) return;
      window.openModal('<div class="instruction-kicker">MERCHANT GCASH QR</div><img class="v24-zoomable v24-qr-large" alt="Merchant GCash QR" src="' + esc(merchantQrUrl) + '"><p>Pinch to zoom the QR image.</p><div class="actions"><button class="secondary" id="v24QrImageClose">Close</button></div>');
      setTimeout(() => document.getElementById("v24QrImageClose")?.addEventListener("click", () => window.closeModal(false)), 0);
    };
    renderQrSettings();
    if (empty) empty.hidden = !!merchantQrUrl;
  }
  function merchantQrMarkup() {
    if (!merchantQrUrl) return window.__lndOriginalMockQR ? window.__lndOriginalMockQR() : "";
    return '<div class="v24-payment-qr"><img class="v24-zoomable" alt="Merchant GCash QR" src="' + esc(merchantQrUrl) + '"><p>Scan the configured merchant QR, then enter the payment reference below.</p></div>';
  }
  if (typeof window.mockQR === "function") window.__lndOriginalMockQR = window.mockQR;
  if (typeof window.mockQR === "function") window.mockQR = merchantQrMarkup;
  const baseGcashFlow = window.gcashPaymentFlow;
  if (typeof baseGcashFlow === "function") {
    window.gcashPaymentFlow = async function () {
      await ensureMerchantQr();
      return baseGcashFlow.apply(this, arguments);
    };
  }
  addQrSettingsCard();
  renderQrSettings();
  document.addEventListener("click", event => {
    if (event.target?.closest?.('[data-settings-tab="payments"]')) setTimeout(() => { addPaymentSetting(); renderQrSettings(); }, 0);
  });
  window.__lndV24MerchantQrAvailable = async () => !!(await ensureMerchantQr());

  function duplicateNameMatches(name, phone) {
    const key = normalizeName(name), contact = phoneKey(phone);
    if (!key) return [];
    return (state.customers || []).map((customer, index) => ({ customer, index }))
      .filter(x => !x.customer.archivedAt && normalizeName(x.customer.name) === key && phoneKey(x.customer.phone) !== contact);
  }
  function duplicateMarkup(matches, title, message, allowCreate) {
    return '<div class="instruction-kicker">CUSTOMER MATCH</div><h2>' + esc(title) + '</h2><p>' + esc(message) + '</p><div class="v24-duplicate-list">' +
      matches.map(x => '<div class="v24-duplicate-row"><div><b>' + esc(x.customer.name) + '</b><div>' + esc(x.customer.phone || "No contact") + '</div><div>' + esc(x.customer.address || "No saved address") + '</div></div><button type="button" class="secondary" data-v24-open-customer="' + x.index + '">Open existing</button></div>').join("") +
      '</div><div class="actions">' + (allowCreate ? '<button type="button" class="primary" id="v24CreateDistinct">Create a different customer</button>' : '') + '<button type="button" class="secondary" id="v24DuplicateDismiss">Back</button></div>';
  }
  function showCustomerDuplicateDialog(matches, title, message, allowCreate) {
    const promise = window.openModal(duplicateMarkup(matches, title, message, allowCreate));
    setTimeout(() => {
      document.querySelectorAll("[data-v24-open-customer]").forEach(button => button.addEventListener("click", () => {
        const index = Number(button.dataset.v24OpenCustomer);
        window.closeModal(false);
        setTimeout(() => window.editCustomer?.(index), 0);
      }));
      document.getElementById("v24CreateDistinct")?.addEventListener("click", () => window.closeModal(true));
      document.getElementById("v24DuplicateDismiss")?.addEventListener("click", () => window.closeModal(false));
    }, 0);
    return promise;
  }
  async function addCustomerV24() {
    const user = window.currentUser?.();
    if (!user || !window.hasPermission?.("customers.edit")) return window.toast?.("Customer edit permission required");
    ensureUiDefaults();
    const establishmentEnabled = state.uiSettings.establishmentSupport === true;
    const promise = window.openModal('<div class="instruction-kicker">CUSTOMER RECORD</div><h2>Add Customer</h2><div class="field"><label for="acName">Name</label><input id="acName" autocomplete="name"></div><div class="field" style="margin-top:9px"><label for="acPhone">Contact</label><input id="acPhone" type="tel" inputmode="tel" autocomplete="tel"></div><div class="field" style="margin-top:9px"><label for="acAddress">Saved address</label><input id="acAddress" autocomplete="street-address"></div>' +
      (establishmentEnabled ? '<div class="field" style="margin-top:9px"><label for="acType">Customer Type</label><select id="acType"><option value="individual">👤 Regular</option><option value="business">🏢 Establishment</option></select></div>' : '') +
      '<div id="acError" class="notice" role="alert" aria-live="polite" hidden style="margin-top:9px"></div><div class="v24-duplicate-box" id="acDuplicateMatches" hidden></div><div class="actions"><button type="button" class="primary" id="acSave">Save Customer</button><button type="button" class="secondary" id="acCancel">Cancel</button></div>');
    const name = document.getElementById("acName"), phone = document.getElementById("acPhone");
    const address = document.getElementById("acAddress"), error = document.getElementById("acError"), warning = document.getElementById("acDuplicateMatches");
    let allowKey = "";
    const showError = (text, field) => { error.textContent = text; error.hidden = false; field?.focus(); };
    function renderNameWarning(matches) {
      warning.hidden = false;
      warning.innerHTML = '<b>A customer with this normalized name already exists.</b><div class="v24-duplicate-list">' +
        matches.map(x => '<div class="v24-duplicate-row"><div><b>' + esc(x.customer.name) + '</b><div>' + esc(x.customer.phone || "No contact") + '</div><div>' + esc(x.customer.address || "No saved address") + '</div></div><button type="button" class="secondary" data-v24-ac-open="' + x.index + '">Open existing</button></div>').join("") +
        '</div><p>Choose an existing record or explicitly confirm a separate customer with this name.</p><button type="button" class="secondary" id="v24CreateSameName">Create separate customer anyway</button>';
      warning.querySelectorAll("[data-v24-ac-open]").forEach(button => button.addEventListener("click", () => {
        const index = Number(button.dataset.v24AcOpen);
        window.closeModal(null);
        setTimeout(() => window.editCustomer?.(index), 0);
      }));
      warning.querySelector("#v24CreateSameName")?.addEventListener("click", () => {
        allowKey = normalizeName(name.value) + "|" + phoneKey(phone.value);
        document.getElementById("acSave").click();
      });
    }
    name.addEventListener("input", () => {
      const matches = duplicateNameMatches(name.value, phone.value);
      if (matches.length) renderNameWarning(matches);
      else { warning.hidden = true; warning.replaceChildren(); }
    });
    document.getElementById("acSave").onclick = () => {
      error.hidden = true;
      const n = name.value.trim(), ph = phone.value.trim(), addr = address.value.trim();
      if (!n) { showError("Customer name is required.", name); return; }
      if (!ph) { showError("Contact number is required.", phone); return; }
      const contactMatch = (state.customers || []).find(c => phoneKey(c.phone) === phoneKey(ph));
      if (contactMatch) { showError("A customer with this contact already exists. Open the existing record instead.", phone); return; }
      const matches = duplicateNameMatches(n, ph);
      const token = normalizeName(n) + "|" + phoneKey(ph);
      if (matches.length && allowKey !== token) { renderNameWarning(matches); return; }
      const type = establishmentEnabled ? (document.getElementById("acType")?.value || "individual") : "individual";
      window.closeModal({ name: n, phone: ph, address: addr, type });
    };
    document.getElementById("acCancel").onclick = () => window.closeModal(null);
    name.focus();
    const result = await promise;
    if (!result) return;
    const customer = { name: result.name, phone: result.phone, address: result.address, type: establishmentEnabled ? result.type : "individual", visits: 0, spend: 0 };
    state.customers = state.customers || [];
    state.customers.push(customer);
    window.audit?.("CUSTOMER_CREATED", "customer", customer.phone, "Customer created: " + customer.name + " · " + (customer.type === "business" ? "Establishment" : "Regular"));
    window.save?.();
    const search = document.getElementById("customerSearch");
    if (search) search.value = "";
    window.renderCustomers?.();
    window.toast?.("Customer saved");
  }
  window.addCustomer = addCustomerV24;
  document.getElementById("addCustomerBtn")?.addEventListener("click", event => {
    if (event.currentTarget.onclick === addCustomerV24) return;
    event.currentTarget.onclick = addCustomerV24;
  }, true);

  window.customerSuggestionRows = function (query) {
    const q = normalizeName(query), phoneQuery = phoneKey(query), customers = [...(state.customers || [])];
    if (!q) {
      const recent = new Map();
      [...(state.transactions || []), ...(state.history || [])].forEach(t => {
        const name = normalizeName(t.customer), timestamp = Number(t.releasedAt || t.createdAt || 0);
        if (name && timestamp > (recent.get(name) || 0)) recent.set(name, timestamp);
      });
      customers.sort((a, b) => (recent.get(normalizeName(b.name)) || 0) - (recent.get(normalizeName(a.name)) || 0) || String(a.name || "").localeCompare(String(b.name || "")));
      return customers.slice(0, 8);
    }
    return customers.filter(c => normalizeName(c.name).includes(q) || phoneKey(c.phone).includes(phoneQuery) || normalizeName(c.address).includes(q)).slice(0, 12);
  };
  let approvedOrderDuplicate = "";
  function askOrderDuplicate(matches, name, phone) {
    const promise = window.openModal(duplicateMarkup(matches, "Choose a customer", "This name matches an existing customer. Select that record, or explicitly continue as a different person.", true));
    setTimeout(() => {
      document.querySelectorAll("[data-v24-open-customer]").forEach(button => button.addEventListener("click", () => {
        const item = matches.find(x => x.index === Number(button.dataset.v24OpenCustomer));
        if (item) window.closeModal({ selected: item.customer });
      }));
      document.getElementById("v24CreateDistinct")?.addEventListener("click", () => window.closeModal({ create: true }));
      document.getElementById("v24DuplicateDismiss")?.addEventListener("click", () => window.closeModal(false));
    }, 0);
    promise.then(result => {
      if (!result) return;
      const nameField = document.getElementById("custName"), phoneField = document.getElementById("custPhone"), addressField = document.getElementById("custAddress");
      if (result.selected) {
        if (nameField) nameField.value = result.selected.name || "";
        if (phoneField) phoneField.value = result.selected.phone || "";
        if (addressField) addressField.value = result.selected.address || "";
        const detail = document.getElementById("customerIdentityDetails");
        if (detail) detail.open = true;
        window.renderCustomerSuggestions?.("", "order");
        window.document.getElementById("checkout")?.click();
      } else if (result.create) {
        approvedOrderDuplicate = normalizeName(name) + "|" + phoneKey(phone);
        window.document.getElementById("checkout")?.click();
      }
    });
  }
  document.addEventListener("click", event => {
    const button = event.target?.closest?.("#checkout");
    if (!button) return;
    const name = document.getElementById("custName")?.value || "";
    const phone = document.getElementById("custPhone")?.value || "";
    const matches = duplicateNameMatches(name, phone);
    if (!matches.length) return;
    const token = normalizeName(name) + "|" + phoneKey(phone);
    if (approvedOrderDuplicate === token) { approvedOrderDuplicate = ""; return; }
    event.preventDefault();
    event.stopImmediatePropagation();
    askOrderDuplicate(matches, name, phone);
  }, true);

  function stockAvailable(p) {
    if (p.unit === "mL") {
      const packages = (p.packages || []).reduce((sum, x) => sum + (Number(x.sizeMl) || 0) * (Number(x.unopenedCount) || 0) + (Number(x.openedRemainingMl) || 0), 0);
      const containers = (state.inventory?.containers || []).filter(c => c.productId === p.id).reduce((sum, c) => sum + (Number(c.qtyMl) || 0), 0);
      return packages + containers;
    }
    return Number(p.stockQty ?? p.stockPc ?? 0) || 0;
  }
  let inventoryFilter = { kind: "all", value: "" };
  function productCategory(p) {
    if (p.type === "detergent") return "Detergent";
    if (p.type === "fabcon") return "Fabcon";
    return String(p.categoryLabel || p.type || "Other");
  }
  function visibleProducts() {
    return (state.inventory?.products || []).filter(p => !p.archived).filter(p => {
      if (inventoryFilter.kind === "all") return true;
      if (inventoryFilter.kind === "detergent" || inventoryFilter.kind === "fabcon") return p.type === inventoryFilter.kind;
      return p.type !== "detergent" && p.type !== "fabcon" && productCategory(p) === inventoryFilter.value;
    });
  }
  function renderInventoryFilters() {
    let bar = document.getElementById("v24InventoryFilters");
    const panel = document.getElementById("invStockPanel");
    if (!panel) return;
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "v24InventoryFilters";
      bar.className = "v24-stock-filters";
      panel.before(bar);
    }
    const custom = [...new Set((state.inventory?.products || []).filter(p => !p.archived && p.type !== "detergent" && p.type !== "fabcon").map(productCategory))].sort();
    const items = [{ kind: "all", value: "", label: "All" }, { kind: "detergent", value: "detergent", label: "Detergent" }, { kind: "fabcon", value: "fabcon", label: "Fabcon" }].concat(custom.map(label => ({ kind: "custom", value: label, label })));
    bar.innerHTML = items.map(item => '<button type="button" class="secondary' + (inventoryFilter.kind === item.kind && inventoryFilter.value === item.value ? ' active' : '') + '" data-v24-inv-filter="' + esc(item.kind) + '" data-v24-inv-value="' + esc(item.value) + '" aria-pressed="' + String(inventoryFilter.kind === item.kind && inventoryFilter.value === item.value) + '">' + esc(item.label) + "</button>").join("");
    bar.querySelectorAll("[data-v24-inv-filter]").forEach(button => button.onclick = () => {
      inventoryFilter = { kind: button.dataset.v24InvFilter, value: button.dataset.v24InvValue || "" };
      decorateBasicInventory();
    });
  }
  function decorateBasicInventory() {
    const panel = document.getElementById("invStockPanel");
    if (!panel || window.inventoryMode?.() !== "basic") return;
    const products = (state.inventory?.products || []).filter(p => !p.archived);
    panel.classList.add("v24-stock-list");
    renderInventoryFilters();
    const rows = [...panel.querySelectorAll(".m4-basic-row")];
    rows.forEach((row, index) => {
      const product = products[index];
      if (!product) return;
      const actions = row.querySelector(".m4-basic-actions");
      const available = stockAvailable(product);
      const low = !!product.reorderAlertEnabled && available <= Number(product.reorderAt || 0);
      const usage = Number(product.basicUsagePerLoad || product.usagePerLoad) || 0;
      const category = productCategory(product);
      const status = low ? "LOW STOCK · restock at " + (Number(product.reorderAt) || 0) + " " + String(product.unit || "") : "In stock";
      const loads = usage > 0 ? " · ~" + Math.floor(available / usage) + " loads" : "";
      row.className = "m4-basic-row v24-stock-row";
      row.dataset.v24ProductType = product.type || "other";
      row.dataset.v24ProductId = product.id;
      row.dataset.v24ProductCategory = category;
      row.innerHTML = '<div class="v24-stock-cell v24-stock-product" data-label="Product"><b>' + esc(product.name) + '</b><small>' + esc(category) + '</small></div><div class="v24-stock-cell v24-stock-quantity" data-label="Available"><b>' + esc(available) + " " + esc(product.unit || "units") + '</b></div><div class="v24-stock-cell v24-stock-status" data-label="Stock status"><span class="' + (low ? "m4-low" : "v24-stock-ok") + '">' + esc(low ? "LOW STOCK" : "In stock") + "</span><small>" + esc(status + loads) + "</small></div>";
      if (actions) {
        actions.classList.add("v24-stock-actions", "v24-stock-cell");
        actions.dataset.label = "Actions";
        row.append(actions);
      }
      const matches = inventoryFilter.kind === "all" ||
        ((inventoryFilter.kind === "detergent" || inventoryFilter.kind === "fabcon") && product.type === inventoryFilter.kind) ||
        (inventoryFilter.kind === "custom" && product.type !== "detergent" && product.type !== "fabcon" && category === inventoryFilter.value);
      row.hidden = !matches;
    });
  }
  const baseRenderInventory = window.renderInventory;
  if (typeof baseRenderInventory === "function") {
    window.renderInventory = function () {
      const result = baseRenderInventory.apply(this, arguments);
      decorateBasicInventory();
      return result;
    };
  }
  document.querySelectorAll("[data-invtab]").forEach(button => button.addEventListener("click", () => setTimeout(decorateBasicInventory, 0)));
  decorateBasicInventory();

  function addDetailsAffordances(root) {
    (root || document).querySelectorAll(".txn-detail-link").forEach(button => {
      if (button.querySelector(".v24-details-cue")) return;
      const cue = document.createElement("span");
      cue.className = "v24-details-cue";
      cue.textContent = "›";
      button.append(cue);
    });
  }
  addDetailsAffordances(document);
  const transactionsRoot = document.getElementById("activeTransactions");
  if (transactionsRoot) new MutationObserver(() => addDetailsAffordances(transactionsRoot)).observe(transactionsRoot, { childList: true, subtree: true });

  const baseBtModel = window.btReceiptModel;
  if (typeof baseBtModel === "function") {
    window.btReceiptModel = function () {
      const model = baseBtModel.apply(this, arguments);
      const rows = [];
      model.rows.forEach(row => {
        if (row.type === "pair" && /\s·\sPending(?: Verification)?$/i.test(row.left || "")) {
          rows.push(Object.assign({}, row, { left: row.left.replace(/\s·\sPending(?: Verification)?$/i, "") }));
          rows.push({ type: "text", text: "Pending verification" });
        } else rows.push(row);
      });
      return Object.assign({}, model, { rows });
    };
  }
  const baseBtPreview = window.btPreviewReceiptHtml;
  if (typeof baseBtPreview === "function") {
    window.btPreviewReceiptHtml = function () {
      return baseBtPreview.apply(this, arguments).replace(/<div style="display:flex;justify-content:space-between;gap:10px;([^"]*)"><span>([\s\S]*?)<\/span><span style="text-align:right">([\s\S]*?)<\/span><\/div>/g, (_, extra, left, right) => '<div class="v24-receipt-pair" style="' + extra + '"><span>' + left + '</span><span>' + right + '</span></div>');
    };
  }
  const baseBrowserPrint = window.openBrowserPrint;
  if (typeof baseBrowserPrint === "function") {
    window.openBrowserPrint = function (title, body, width) {
      const layout = '<style>.row{display:grid!important;grid-template-columns:minmax(0,1fr) max-content!important;align-items:start!important;gap:6px!important}.row>span:first-child,.row>b:first-child{min-width:0;overflow-wrap:anywhere}.row>span:last-child,.row>b:last-child{white-space:nowrap!important;text-align:right;justify-self:end}</style>';
      return baseBrowserPrint.call(this, title, layout + body, width);
    };
  }

  function markZoomableImages(root) {
    (root || document).querySelectorAll("#genericModalBox img").forEach(image => image.classList.add("v24-zoomable"));
  }
  markZoomableImages(document);
  const modalBox = document.getElementById("genericModalBox");
  if (modalBox) new MutationObserver(() => markZoomableImages(modalBox)).observe(modalBox, { childList: true, subtree: true });
  function targetAllowsZoom(target) {
    return !!(target && target.closest && target.closest("#genericModalBox img.v24-zoomable, img.v24-zoomable"));
  }
  document.addEventListener("touchstart", event => {
    if (event.touches?.length > 1 && !targetAllowsZoom(event.target)) event.preventDefault();
  }, { capture: true, passive: false });
  document.addEventListener("touchmove", event => {
    if (event.touches?.length > 1 && !targetAllowsZoom(event.target)) event.preventDefault();
  }, { capture: true, passive: false });
  document.addEventListener("gesturestart", event => {
    if (!targetAllowsZoom(event.target)) event.preventDefault();
  }, { capture: true, passive: false });
  document.addEventListener("gesturechange", event => {
    if (!targetAllowsZoom(event.target)) event.preventDefault();
  }, { capture: true, passive: false });
  document.addEventListener("wheel", event => {
    if (event.ctrlKey && !targetAllowsZoom(event.target)) event.preventDefault();
  }, { capture: true, passive: false });

  if (typeof window.resetOrderPaymentDefaults === "function" && !window.hasOrderDraft?.()) window.resetOrderPaymentDefaults();
  window.__lndV24Ready = true;
})();
