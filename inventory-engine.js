/* LND Classic inventory accounting core. Framework-free and usable in Node tests. */
(function attachInventoryEngine(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.LNDInventoryEngine = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function inventoryEngineFactory() {
  'use strict';

  const MODES = new Set(['disabled', 'basic', 'packaged']);
  const PACKAGE_POLICIES = new Set(['always-confirm', 'remember-preferred', 'fully-automatic']);
  const MODEL_VERSION = 2;
  const UNITS = new Set(['mL', 'g', 'pc', 'serving']);
  const SCALE = 1000;
  const clone = value => structuredClone(value);
  const resultError = (code, message, extra = {}) => ({ ok: false, code, message, ...extra });
  const normalizeName = value => String(value || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase();

  function toTicks(value) {
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0 || !Number.isSafeInteger(Math.round(n * SCALE))) return null;
    const ticks = Math.round(n * SCALE);
    return Math.abs(ticks / SCALE - n) < 1e-8 ? ticks : null;
  }
  function fromTicks(ticks) {
    return ticks / SCALE;
  }
  function normalizePackagePolicy(value) {
    if (PACKAGE_POLICIES.has(value)) return value;
    if (value === 'attendant') return 'always-confirm';
    if (value === 'automatic' || value == null) return 'remember-preferred';
    return null;
  }
  function emptyInventory({ mode = 'basic', automaticDeduction = true, packageOpeningPolicy = 'remember-preferred' } = {}) {
    if (!MODES.has(mode)) throw new TypeError(`Unsupported inventory mode: ${mode}`);
    const policy = normalizePackagePolicy(packageOpeningPolicy);
    if (!policy) throw new TypeError(`Unsupported package opening policy: ${packageOpeningPolicy}`);
    return {
      modelVersion: MODEL_VERSION,
      mode,
      automaticDeduction: automaticDeduction !== false,
      configurationNeedsSetup: false,
      packageOpeningPolicy: policy,
      nextOpenedSequence: 0,
      products: [],
      packageDefinitions: [],
      balances: {},
      movements: [],
      legacyMovements: [],
      operations: {},
      returnedConsumptions: {},
      migrations: [],
      exceptions: []
    };
  }

  function totalTicks(data, productId) {
    const balance = data.balances[productId];
    if (!balance) return null;
    let total = balance.looseTicks;
    for (const lot of balance.openedLots || []) total += lot.quantityTicks;
    for (const definition of data.packageDefinitions) {
      if (definition.productId !== productId) continue;
      total += definition.sizeTicks * (balance.unopenedCounts[definition.id] || 0);
    }
    return total;
  }

  function validateInventory(data) {
    if (!data || data.modelVersion !== MODEL_VERSION || !MODES.has(data.mode)) return 'Inventory model or mode is invalid';
    if (!PACKAGE_POLICIES.has(data.packageOpeningPolicy)) return 'Package opening policy is invalid';
    if (!Number.isSafeInteger(data.nextOpenedSequence) || data.nextOpenedSequence < 0) return 'Opened-stock sequence is invalid';
    if (!Array.isArray(data.products) || !Array.isArray(data.packageDefinitions) || !data.balances || typeof data.balances !== 'object') return 'Inventory product or balance data is invalid';
    if (data.exceptions != null && !Array.isArray(data.exceptions)) return 'Inventory exception data is invalid';
    const exceptionIds=new Set();
    for(const exception of data.exceptions||[]){
      if(!exception?.id||exceptionIds.has(String(exception.id)))return 'Inventory exception ID is missing or duplicated';
      exceptionIds.add(String(exception.id));
      if(!exception.operationId||!exception.productId||!Number.isSafeInteger(exception.requiredTicks)||exception.requiredTicks<=0
        ||!Number.isSafeInteger(exception.recordedAvailableTicks)||exception.recordedAvailableTicks<0
        ||!Number.isSafeInteger(exception.recordedDeductionTicks)||exception.recordedDeductionTicks<0
        ||!Number.isSafeInteger(exception.unaccountedTicks)||exception.unaccountedTicks<=0
        ||exception.recordedDeductionTicks>exception.recordedAvailableTicks
        ||exception.recordedDeductionTicks+exception.unaccountedTicks!==exception.requiredTicks
        ||!Number.isSafeInteger(exception.timestamp)||exception.timestamp<0
        ||!['unresolved','resolved'].includes(exception.status))return `Inventory exception ${exception.id} is malformed`;
    }
    const productIds = new Set();
    const lotIds = new Set();
    let maxOpenedSequence = 0;
    for (const product of data.products) {
      if (!product.id || productIds.has(String(product.id))) return `Duplicate or missing product ID: ${product.id || '(empty)'}`;
      productIds.add(String(product.id));
      if (!UNITS.has(product.baseUnit)) return `Unsupported base unit for ${product.id}`;
      if (!Number.isSafeInteger(product.approachingLowTicks) || !Number.isSafeInteger(product.lowStockTicks)
        || product.approachingLowTicks < 0 || product.lowStockTicks < 0) return `Invalid threshold for ${product.id}`;
      if (product.approachingLowTicks < product.lowStockTicks) return `Approaching-low threshold is below low threshold for ${product.id}`;
      if (product.preferredPackageId != null && !data.packageDefinitions.some(item => item.id === product.preferredPackageId && item.productId === product.id)) return `Preferred package is invalid for ${product.id}`;
    }
    const packageIds = new Set();
    for (const definition of data.packageDefinitions) {
      if (!definition.id || packageIds.has(String(definition.id))) return `Duplicate or missing package ID: ${definition.id || '(empty)'}`;
      packageIds.add(String(definition.id));
      if (!productIds.has(String(definition.productId))) return `Package ${definition.id} has no product`;
      if (!Number.isSafeInteger(definition.sizeTicks) || definition.sizeTicks <= 0) return `Invalid package size for ${definition.id}`;
    }
    for (const product of data.products) {
      const balance = data.balances[product.id];
      if (!balance || !Number.isSafeInteger(balance.looseTicks) || balance.looseTicks < 0) return `Invalid loose stock balance for ${product.id}`;
      if (!balance.unopenedCounts || typeof balance.unopenedCounts !== 'object') return `Missing package counts for ${product.id}`;
      if (!Array.isArray(balance.openedLots)) return `Missing opened stock lots for ${product.id}`;
      for (const definition of data.packageDefinitions.filter(item => item.productId === product.id)) {
        const count = balance.unopenedCounts[definition.id] ?? 0;
        if (!Number.isSafeInteger(count) || count < 0) return `Invalid unopened count for ${definition.id}`;
      }
      for (const [packageId, count] of Object.entries(balance.unopenedCounts)) {
        const definition = data.packageDefinitions.find(item => item.id === packageId && item.productId === product.id);
        if (count !== 0 && !definition) return `Orphan unopened package count ${packageId}`;
      }
      const total = balance.looseTicks + data.packageDefinitions
        .filter(item => item.productId === product.id)
        .reduce((sum, item) => sum + item.sizeTicks * (balance.unopenedCounts[item.id] || 0), 0)
        + balance.openedLots.reduce((sum, lot) => sum + lot.quantityTicks, 0);
      if (!Number.isSafeInteger(total)) return `Stock total exceeds safe fixed-point range for ${product.id}`;
      for (const lot of balance.openedLots) {
        const packageDefinition = data.packageDefinitions.find(item => item.id === lot.packageId && item.productId === product.id);
        if (!lot.id || !packageDefinition || !Number.isSafeInteger(lot.quantityTicks) || lot.quantityTicks <= 0
          || !Number.isSafeInteger(lot.fifoOrder) || lot.fifoOrder < 0
          || !(lot.openedAt === null || (Number.isSafeInteger(lot.openedAt) && lot.openedAt >= 0))) return `Invalid opened stock lot for ${product.id}`;
        if (lotIds.has(lot.id)) return `Duplicate opened stock lot ID ${lot.id}`;
        lotIds.add(lot.id);
        maxOpenedSequence = Math.max(maxOpenedSequence, lot.fifoOrder);
      }
    }
    if (data.nextOpenedSequence < maxOpenedSequence) return 'Opened-stock sequence is behind recorded lots';
    for (const productId of Object.keys(data.balances)) {
      if (!productIds.has(String(productId))) return `Balance references missing product ${productId}`;
    }
    if (!Array.isArray(data.movements) || !Array.isArray(data.legacyMovements) || !data.operations || typeof data.operations !== 'object') return 'Inventory ledger state is invalid';
    if (data.returnedConsumptions && typeof data.returnedConsumptions !== 'object') return 'Inventory return markers are invalid';
    if (data.configurationNeedsSetup !== undefined && typeof data.configurationNeedsSetup !== 'boolean') return 'Inventory setup state is invalid';
    return null;
  }

  function availablePackages(data, productId) {
    const balance = data.balances[productId];
    return data.packageDefinitions.filter(item => item.productId === productId)
      .map(item => ({ id: String(item.id), sizeTicks: item.sizeTicks, count: balance?.unopenedCounts?.[item.id] || 0 }))
      .filter(item => item.count > 0);
  }

  function openedTicksByPackage(balance, packageId = null) {
    return (balance?.openedLots || []).reduce((sum, lot) => sum + (packageId == null || lot.packageId === packageId ? lot.quantityTicks : 0), 0);
  }

  function migrationOpeningEvidence(data, productId, definitions) {
    const openings = (data.movements || []).map((movement, index) => ({ movement, index }))
      .filter(({ movement }) => movement.productId === productId && movement.kind === 'package_opening')
      .sort((a, b) => Number(b.movement.timestamp ?? b.movement.ts ?? -Infinity) - Number(a.movement.timestamp ?? a.movement.ts ?? -Infinity) || b.index - a.index);
    const latest = openings[0]?.movement;
    if (!latest || !Number.isFinite(Number(latest.timestamp ?? latest.ts))) return null;
    const before = new Map((latest.before?.packages || []).map(item => [String(item.id), Number(item.unopenedCount)]));
    const after = new Map((latest.after?.packages || []).map(item => [String(item.id), Number(item.unopenedCount)]));
    const decreased = definitions.filter(definition => Number.isFinite(before.get(definition.id))
      && Number.isFinite(after.get(definition.id)) && before.get(definition.id) > after.get(definition.id));
    return decreased.length === 1 ? { packageId: decreased[0].id, movementId: latest.id || latest.operationId || null } : null;
  }

  // Converts persisted model v1 balances to package-attributed opened lots.
  // The legacy quantity is conserved exactly; no stock movement is invented.
  function migrateInventoryModelV1ToV2(source, options = {}) {
    try {
      if (!source || typeof source !== 'object') throw new Error('Inventory model is missing');
      if (source.modelVersion === MODEL_VERSION) return { ok: true, unchanged: true, inventory: clone(source), report: { from: MODEL_VERSION, to: MODEL_VERSION, unchanged: true } };
      if (source.modelVersion !== 1 || !Array.isArray(source.products) || !Array.isArray(source.packageDefinitions)
        || !source.balances || typeof source.balances !== 'object') throw new Error('Only a valid inventory model v1 can be upgraded');
      const now = options.now || (() => Date.now());
      const migrationAt = now();
      const upgraded = clone(source);
      const policy = normalizePackagePolicy(source.packageOpeningPolicy);
      if (!policy) throw new Error('Unknown package opening policy; inventory needs review');
      upgraded.packageOpeningPolicy = policy;
      upgraded.modelVersion = MODEL_VERSION;
      upgraded.nextOpenedSequence = 0;
      upgraded.migrations = Array.isArray(upgraded.migrations) ? upgraded.migrations : [];
      const effectiveMode = source.mode === 'disabled' ? source.resumeMode : source.mode;
      const attributions = [];
      for (const item of upgraded.products) {
        const balance = upgraded.balances[item.id];
        if (!balance || !Number.isSafeInteger(balance.looseTicks) || balance.looseTicks < 0) throw new Error(`Invalid v1 loose balance for ${item.id}`);
        if (!balance.unopenedCounts || typeof balance.unopenedCounts !== 'object') throw new Error(`Invalid v1 unopened counts for ${item.id}`);
        const beforeTotal = totalTicks(source, item.id);
        balance.openedLots = [];
        const definitions = upgraded.packageDefinitions.filter(definition => definition.productId === item.id && definition.active !== false);
        if(item.preferredPackageId!=null&&!definitions.some(definition=>definition.id===item.preferredPackageId)){
          upgraded.migrations.push({id:`invalid-preference:${item.id}`,type:'invalid_preferred_package_cleared',productId:item.id,originalPackageId:item.preferredPackageId,reason:'Preferred packaging did not match an active package definition'});
          item.preferredPackageId=null;
        }
        if (effectiveMode === 'packaged' && definitions.length && balance.looseTicks > 0) {
          let packageId = definitions.some(definition => definition.id === item.preferredPackageId) ? item.preferredPackageId : null;
          let basis = packageId ? 'existing_valid_preferred_packaging' : null;
          let movementId = null;
          if (!packageId) {
            const evidence = migrationOpeningEvidence(source, item.id, definitions);
            if (evidence) { packageId = evidence.packageId; movementId = evidence.movementId; basis = 'most_recent_identifiable_package_opening'; }
          }
          if (!packageId) {
            const selected = [...definitions].sort((a, b) => b.sizeTicks - a.sizeTicks || String(a.id).localeCompare(String(b.id)))[0];
            packageId = selected.id;
            basis = 'largest_configured_package_deterministic_tie_break';
          }
          const lotSequence = ++upgraded.nextOpenedSequence;
          balance.openedLots.push({ id: `migration-v2:${item.id}`, packageId, quantityTicks: balance.looseTicks,
            openedAt: null, fifoOrder: lotSequence, source: 'migration', attributionBasis: basis });
          attributions.push({ productId: item.id, productName: item.name, quantityTicks: balance.looseTicks, packageId, basis, sourceMovementId: movementId });
          balance.looseTicks = 0;
        }
        if (totalTicks(upgraded, item.id) !== beforeTotal) throw new Error(`Migration did not conserve stock for ${item.id}`);
      }
      upgraded.migrations.push({ id: 'inventory-model-v2', fromVersion: 1, toVersion: MODEL_VERSION, at: migrationAt,
        openedStockAttributions: attributions });
      const invalid = validateInventory(upgraded);
      if (invalid) throw new Error(invalid);
      return { ok: true, inventory: upgraded, report: { from: 1, to: MODEL_VERSION, at: migrationAt, openedStockAttributions: attributions } };
    } catch (error) {
      return { ok: false, code: 'INVENTORY_MODEL_MIGRATION_FAILED', message: error.message, inventory: clone(source) };
    }
  }

  // Exact lexicographic optimization: minimum number, then minimum total size
  // covering need, then lexically stable package-ID multiset.
  function selectPackages(packages, needTicks) {
    if (!Number.isSafeInteger(needTicks) || needTicks < 0) return { ok: false, code: 'INVALID_NEED' };
    if (needTicks === 0) return { ok: true, selection: {}, count: 0, totalTicks: 0 };
    const items = packages.filter(item => Number.isSafeInteger(item.sizeTicks) && item.sizeTicks > 0 && Number.isSafeInteger(item.count) && item.count > 0)
      .map(item => ({ id: String(item.id), sizeTicks: item.sizeTicks, count: item.count }));
    if (!items.length || items.reduce((sum, item) => sum + item.sizeTicks * item.count, 0) < needTicks) return { ok: false, code: 'INSUFFICIENT_PACKAGES' };

    let remaining = needTicks;
    let minCount = 0;
    for (const item of [...items].sort((a, b) => b.sizeTicks - a.sizeTicks || a.id.localeCompare(b.id))) {
      const use = Math.min(item.count, Math.ceil(remaining / item.sizeTicks));
      minCount += use;
      remaining -= use * item.sizeTicks;
      if (remaining <= 0) break;
    }

    const byId = [...items].sort((a, b) => a.id.localeCompare(b.id));
    const suffixCount = Array(byId.length + 1).fill(0);
    for (let i = byId.length - 1; i >= 0; i--) suffixCount[i] = suffixCount[i + 1] + byId[i].count;
    function extreme(i, slots, largest) {
      let left = slots, sum = 0;
      const rest = byId.slice(i).sort((a, b) => largest ? b.sizeTicks - a.sizeTicks : a.sizeTicks - b.sizeTicks || a.id.localeCompare(b.id));
      for (const item of rest) {
        const use = Math.min(left, item.count);
        sum += use * item.sizeTicks;
        left -= use;
        if (!left) break;
      }
      return left ? null : sum;
    }
    let bestTotal = Infinity;
    let bestCounts = null;
    const counts = Array(byId.length).fill(0);
    function visit(i, slots, sum) {
      if (i === byId.length) {
        if (slots === 0 && sum >= needTicks && (sum < bestTotal || (sum === bestTotal && lexCountsEarlier(counts, bestCounts)))) {
          bestTotal = sum;
          bestCounts = [...counts];
        }
        return;
      }
      if (slots < 0 || slots > suffixCount[i]) return;
      const maxRest = extreme(i, slots, true);
      const minRest = extreme(i, slots, false);
      if (maxRest === null || sum + maxRest < needTicks || (bestTotal !== Infinity && sum + minRest > bestTotal)) return;
      const item = byId[i];
      const minHere = Math.max(0, slots - suffixCount[i + 1]);
      const maxHere = Math.min(item.count, slots);
      // Higher counts of the lexically earlier package ID are examined first.
      for (let count = maxHere; count >= minHere; count--) {
        const nextSum = sum + count * item.sizeTicks;
        const nextSlots = slots - count;
        const restMax = extreme(i + 1, nextSlots, true);
        if (restMax === null || nextSum + restMax < needTicks) continue;
        const restMin = extreme(i + 1, nextSlots, false);
        if (bestTotal !== Infinity && nextSum + restMin > bestTotal) continue;
        counts[i] = count;
        visit(i + 1, nextSlots, nextSum);
      }
      counts[i] = 0;
    }
    function lexCountsEarlier(candidate, current) {
      if (!current) return true;
      for (let i = 0; i < candidate.length; i++) {
        if (candidate[i] !== current[i]) return candidate[i] > current[i];
      }
      return false;
    }
    visit(0, minCount, 0);
    if (!bestCounts) return { ok: false, code: 'NO_FEASIBLE_SELECTION' };
    const selection = {};
    bestCounts.forEach((count, index) => { if (count) selection[byId[index].id] = count; });
    return { ok: true, selection, count: minCount, totalTicks: bestTotal };
  }

  function createEngine(initial, options = {}) {
    const now = options.now || (() => Date.now());
    let data = clone(initial || emptyInventory());
    if (data.modelVersion === 1) {
      const upgraded = migrateInventoryModelV1ToV2(data, { now });
      if (!upgraded.ok) throw new TypeError(upgraded.message);
      data = upgraded.inventory;
    }
    const persist = options.persist || (() => {});
    const authorize = options.authorize || (() => true);
    const idFactory = options.idFactory || (() => `inv-${now()}-${Math.random().toString(36).slice(2, 10)}`);
    const permission = (action, context) => authorize(action, context) !== false;
    const product = (draft, productId) => draft.products.find(item => item.id === productId && item.active !== false && !item.archived);
    const defs = (draft, productId) => draft.packageDefinitions.filter(item => item.productId === productId);
    const total = (draft, productId) => totalTicks(draft, productId);
    const breakdown = (draft, productId) => ({
      looseTicks: draft.balances[productId].looseTicks,
      packages: defs(draft, productId).map(definition => ({ id: definition.id,
        unopenedCount: draft.balances[productId].unopenedCounts[definition.id] || 0,
        openedTicks: openedTicksByPackage(draft.balances[productId], definition.id) })),
      openedLots: clone(draft.balances[productId].openedLots || [])
    });
    function apply(op, change) {
      if (!op || !op.operationId || typeof op.operationId !== 'string') return resultError('OPERATION_ID_REQUIRED', 'A unique operation ID is required');
      const prior = data.operations[op.operationId];
      if (prior) return { ...clone(prior.result), duplicate: true };
      if (!permission(op.action, op.context || {})) return resultError('UNAUTHORIZED', 'This inventory action is not authorized');
      const draft = clone(data);
      const result = change(draft);
      if (!result?.ok) return result || resultError('NO_RESULT', 'Inventory operation did not produce a result');
      const invalid = validateInventory(draft);
      if (invalid) return resultError('INVALID_STATE', invalid);
      const record = { operationId: op.operationId, action: op.action, actor: String(op.actor || 'Unknown'), timestamp: now(), reason: String(op.reason || ''), ...(op.authorization&&typeof op.authorization==='object'?{authorization:{actorId:String(op.authorization.actorId||''),approverId:String(op.authorization.approverId||'')}}:{}), result: clone(result) };
      draft.operations[op.operationId] = record;
      try { persist(clone(draft), { ...record }); }
      catch (error) { return resultError('PERSIST_FAILED', error?.message || 'Inventory persistence failed; prior state is retained'); }
      data = draft;
      return result;
    }
    function appendMovement(draft, op, movement) {
      const index = draft.movements.filter(item => item.operationId === op.operationId).length;
      draft.movements.push({ id: `${op.operationId}:movement:${index + 1}`, operationId: op.operationId, timestamp: now(), actor: String(op.actor || 'Unknown'), ...movement });
    }
    function assertModeAllowsStock(dataValue) {
      return dataValue.mode !== 'disabled';
    }
    function makeBalance() { return { looseTicks: 0, unopenedCounts: {}, openedLots: [] }; }
    function requireActiveMode(draft) {
      return draft.mode !== 'disabled';
    }

    const api = {
      snapshot: () => clone(data),
      configure(op, changes) {
        return apply({ ...op, action: op?.action || 'inventory.configure' }, draft => {
          if (changes.automaticDeduction === true && draft.configurationNeedsSetup) return resultError('INVENTORY_SETUP_REQUIRED', 'Configure an active consumable mapping before enabling automatic deductions');
          if (draft.mode === 'disabled' && ('automaticDeduction' in changes || 'packageOpeningPolicy' in changes)) {
            // Owner may configure safe re-enable behavior while inventory is disabled.
          }
          if ('automaticDeduction' in changes) draft.automaticDeduction = changes.automaticDeduction === true;
          if ('packageOpeningPolicy' in changes) {
            const policy = normalizePackagePolicy(changes.packageOpeningPolicy);
            if (!policy) return resultError('INVALID_PACKAGE_POLICY', 'Choose Always confirm, Remember preferred packaging, or Fully automatic');
            draft.packageOpeningPolicy = policy;
          }
          return { ok:true, automaticDeduction:draft.automaticDeduction, packageOpeningPolicy:draft.packageOpeningPolicy };
        });
      },
      completeConfiguration(op, mappings) {
        return apply({ ...op, action: op?.action || 'inventory.configure' }, draft => {
          if (!draft.configurationNeedsSetup) return { ok:true, unchanged:true };
          const active = new Map(draft.products.filter(item => item.active !== false && !item.archived).map(item => [item.id,item]));
          const selected = Object.entries(mappings || {}).filter(([,id]) => id !== '' && id != null);
          if (!selected.length || selected.some(([kind,id]) => !['detergent','fabcon'].includes(kind) || !active.has(String(id)) || String(active.get(String(id)).category).trim().toLocaleLowerCase() !== kind)) return resultError('ACTIVE_MAPPING_REQUIRED', 'Select at least one active matching detergent or fabcon product in Services settings before resuming inventory deductions');
          draft.configurationNeedsSetup = false;
          return { ok:true, configuredMappings:selected.length };
        });
      },
      resetStockQuantities(op) {
        return apply({ ...op, action: op?.action || 'inventory.resetStock' }, draft => {
          if (!String(op.reason || '').trim()) return resultError('REASON_REQUIRED', 'A reset reason is required');
          const productIds = draft.products.map(item => item.id);
          let changed = 0, totalBeforeTicks = 0;
          for (const item of draft.products) {
            const balance = draft.balances[item.id], before = total(draft,item.id), beforeData = breakdown(draft,item.id);
            totalBeforeTicks += before;
            const hadPackageCounts = Object.values(balance.unopenedCounts || {}).some(count => count > 0);
            if (before !== 0 || hadPackageCounts) changed++;
            balance.looseTicks = 0;
            balance.openedLots = [];
            for (const definition of defs(draft,item.id)) balance.unopenedCounts[definition.id] = 0;
            const after = total(draft,item.id);
            if (before !== 0 || hadPackageCounts) appendMovement(draft,op,{productId:item.id,productName:item.name,kind:'stock_quantities_reset',quantityDeltaTicks:after-before,unit:item.baseUnit,beforeTotalTicks:before,afterTotalTicks:after,reason:String(op.reason).trim(),before:beforeData,after:breakdown(draft,item.id)});
          }
          return { ok:true, productIds, productCount:productIds.length, changedProductCount:changed, totalBeforeTicks };
        });
      },
      resetInventoryConfiguration(op) {
        return apply({ ...op, action: op?.action || 'inventory.resetConfiguration' }, draft => {
          if (!String(op.reason || '').trim()) return resultError('REASON_REQUIRED', 'A reset reason is required');
          const productIds = draft.products.map(item => item.id), activeIds = [], packageCount = draft.packageDefinitions.filter(definition => definition.active !== false).length;
          for (const item of draft.products) {
            const balance = draft.balances[item.id], before = total(draft,item.id), beforeData = breakdown(draft,item.id);
            if (item.active !== false && !item.archived) activeIds.push(item.id);
            balance.looseTicks = 0;
            balance.openedLots = [];
            for (const definition of defs(draft,item.id)) balance.unopenedCounts[definition.id] = 0;
            item.active = false; item.archived = true; item.archivedAt = now(); item.archivedBy = String(op.actor || 'Unknown');
            for (const definition of defs(draft,item.id)) definition.active = false;
            const after = total(draft,item.id);
            appendMovement(draft,op,{productId:item.id,productName:item.name,kind:'inventory_configuration_reset',quantityDeltaTicks:after-before,unit:item.baseUnit,beforeTotalTicks:before,afterTotalTicks:after,reason:String(op.reason).trim(),before:beforeData,after:breakdown(draft,item.id)});
          }
          draft.automaticDeduction = false;
          draft.configurationNeedsSetup = true;
          return { ok:true, productIds, archivedProductIds:activeIds, productCount:productIds.length, archivedProductCount:activeIds.length, packageDefinitionCount:packageCount, automaticDeduction:false, configurationNeedsSetup:true };
        });
      },
      totalTicks: productId => total(data, productId),
      total: productId => fromTicks(total(data, productId) ?? 0),
      status(productId) {
        const p = product(data, productId); if (!p) return 'unknown';
        const quantity = total(data, productId);
        if (quantity <= 0) return 'out-of-stock';
        if (quantity <= p.lowStockTicks) return 'low';
        if (quantity <= p.approachingLowTicks) return 'approaching-low';
        return 'sufficient';
      },
      addProduct(op, config) {
        return apply({ ...op, action: op?.action || 'inventory.configure' }, draft => {
          if (!requireActiveMode(draft)) return resultError('INVENTORY_DISABLED', 'Inventory is disabled');
          const id = String(config?.id || '');
          if (!id || draft.products.some(item => item.id === id)) return resultError('DUPLICATE_PRODUCT', 'Product ID is missing or already used');
          const baseUnit = config.baseUnit;
          if (!UNITS.has(baseUnit)) return resultError('INVALID_UNIT', 'Choose a supported base unit');
          const low = config.lowStockTicks ?? 0, approaching = config.approachingLowTicks ?? 0;
          if (!Number.isSafeInteger(low) || low < 0 || !Number.isSafeInteger(approaching) || approaching < low) return resultError('INVALID_THRESHOLD', 'Stock thresholds are invalid');
          const item = { id, name: String(config.name || '').trim(), category: String(config.category || 'Other').trim(), baseUnit, lowStockTicks: low, approachingLowTicks: approaching, active: true, preferredPackageId: null, consumption: clone(config.consumption || null), pricing: clone(config.pricing || null) };
          if (!item.name) return resultError('NAME_REQUIRED', 'Product name is required');
          if (draft.products.some(existing => existing.active !== false && normalizeName(existing.name) === normalizeName(item.name))) return resultError('DUPLICATE_PRODUCT_NAME', 'An active stock item already uses this product name');
          draft.products.push(item); draft.balances[id] = makeBalance();
          const openingTicks = config.openingStockTicks ?? toTicks(config.openingStock ?? 0);
          if (!Number.isSafeInteger(openingTicks) || openingTicks < 0) return resultError('INVALID_QUANTITY', 'Opening stock must be a non-negative base-unit quantity');
          if (openingTicks > 0) {
            draft.balances[id].looseTicks = openingTicks;
            appendMovement(draft, op, { productId:id, productName:item.name, kind:'opening_balance', quantityDeltaTicks:openingTicks, unit:baseUnit, beforeTotalTicks:0, afterTotalTicks:openingTicks, reason:String(op.reason || 'Opening stock'), before:{looseTicks:0,packages:[]}, after:breakdown(draft,id) });
          }
          return { ok: true, productId: id };
        });
      },
      updateProduct(op, productId, changes) {
        return apply({ ...op, action: op?.action || 'inventory.configure' }, draft => {
          if (!requireActiveMode(draft)) return resultError('INVENTORY_DISABLED', 'Inventory is disabled');
          const item = product(draft, productId); if (!item) return resultError('PRODUCT_NOT_FOUND', 'Product was not found');
          if (changes.baseUnit && changes.baseUnit !== item.baseUnit && (total(draft, productId) !== 0 || draft.movements.some(move => move.productId === productId))) return resultError('UNIT_CHANGE_BLOCKED', 'A product with stock or history cannot change base unit');
          if (changes.baseUnit && !UNITS.has(changes.baseUnit)) return resultError('INVALID_UNIT', 'Choose a supported base unit');
          const low = changes.lowStockTicks ?? item.lowStockTicks;
          const approaching = changes.approachingLowTicks ?? item.approachingLowTicks;
          if (!Number.isSafeInteger(low) || low < 0 || !Number.isSafeInteger(approaching) || approaching < low) return resultError('INVALID_THRESHOLD', 'Stock thresholds are invalid');
          item.name = String(changes.name ?? item.name).trim();
          if (!item.name) return resultError('NAME_REQUIRED', 'Product name is required');
          if (draft.products.some(existing => existing.id !== productId && existing.active !== false && normalizeName(existing.name) === normalizeName(item.name))) return resultError('DUPLICATE_PRODUCT_NAME', 'An active stock item already uses this product name');
          item.category = String(changes.category ?? item.category).trim() || 'Other';
          item.baseUnit = changes.baseUnit || item.baseUnit;
          item.lowStockTicks = low; item.approachingLowTicks = approaching;
          if ('consumption' in changes) item.consumption = clone(changes.consumption);
          if ('pricing' in changes) item.pricing = clone(changes.pricing);
          if (Object.hasOwn(changes, 'preferredPackageId')) {
            const preferred = changes.preferredPackageId == null || changes.preferredPackageId === '' ? null : String(changes.preferredPackageId);
            if (preferred && draft.mode !== 'packaged') return resultError('MODE_REQUIRES_PACKAGED', 'Preferred packaging can be set only in Packaged mode');
            if (preferred && !draft.packageDefinitions.some(definition => definition.id === preferred && definition.productId === productId && definition.active !== false)) return resultError('INVALID_PACKAGE', 'Choose an active package definition for this product');
            const previous = item.preferredPackageId || null;
            if (previous !== preferred) {
              item.preferredPackageId = preferred;
              appendMovement(draft, op, { productId, kind: 'package_preference_changed', quantityDeltaTicks: 0, unit: item.baseUnit,
                beforeTotalTicks: total(draft, productId), afterTotalTicks: total(draft, productId),
                reason: String(op.reason || 'Preferred packaging updated'), before: { preferredPackageId: previous }, after: { preferredPackageId: preferred } });
            }
          }
          return { ok: true, productId };
        });
      },
      setPreferredPackage(op, productId, packageId) {
        return api.updateProduct({ ...op, action: op?.action || 'inventory.configure' }, productId, { preferredPackageId: packageId || null });
      },
      archiveProduct(op, productId) {
        return apply({ ...op, action: op?.action || 'inventory.configure' }, draft => {
          if (!requireActiveMode(draft)) return resultError('INVENTORY_DISABLED', 'Inventory is disabled');
          const item = product(draft, productId); if (!item) return resultError('PRODUCT_NOT_FOUND', 'Product was not found');
          if (total(draft, productId) !== 0) return resultError('STOCK_REMAINS', 'Reconcile stock to zero before archiving');
          item.active = false; item.archivedAt = now(); item.archivedBy = String(op.actor || 'Unknown');
          return { ok: true, productId };
        });
      },
      definePackage(op, productId, definition) {
        return apply({ ...op, action: op?.action || 'inventory.configure' }, draft => {
          if (!requireActiveMode(draft)) return resultError('INVENTORY_DISABLED', 'Inventory is disabled');
          const item = product(draft, productId); if (!item) return resultError('PRODUCT_NOT_FOUND', 'Product was not found');
          if (draft.mode !== 'packaged') return resultError('MODE_REQUIRES_PACKAGED', 'Package definitions can be managed only in Packaged mode');
          const sizeTicks = definition.sizeTicks ?? toTicks(definition.size);
          if (!definition.id || draft.packageDefinitions.some(pack => pack.id === definition.id)) return resultError('DUPLICATE_PACKAGE', 'Package ID is missing or already used');
          if (!Number.isSafeInteger(sizeTicks) || sizeTicks <= 0) return resultError('INVALID_PACKAGE_SIZE', 'Package size must be positive in the product base unit');
          draft.packageDefinitions.push({ id: String(definition.id), productId, label: String(definition.label || '').trim() || fromTicks(sizeTicks) + ' ' + item.baseUnit, sizeTicks, active: true });
          draft.balances[productId].unopenedCounts[definition.id] = 0;
          appendMovement(draft, op, { productId, kind: 'package_configured', quantityDeltaTicks: 0, unit: item.baseUnit, beforeTotalTicks: total(draft, productId), afterTotalTicks: total(draft, productId), reason: String(op.reason || 'Package definition added'), before: breakdown(draft, productId), after: breakdown(draft, productId) });
          return { ok: true, packageId: String(definition.id) };
        });
      },
      archivePackageDefinition(op, productId, packageId) {
        return apply({ ...op, action: op?.action || 'inventory.configure' }, draft => {
          const item=product(draft,productId),definition=draft.packageDefinitions.find(entry=>entry.id===packageId&&entry.productId===productId);
          if(!item||!definition)return resultError('PACKAGE_NOT_FOUND','Package definition was not found');
          const balance=draft.balances[productId];
          if((balance.unopenedCounts[packageId]||0)>0||openedTicksByPackage(balance,packageId)>0)return resultError('PACKAGE_STOCK_REMAINS','Reconcile package stock before archiving this definition');
          if(definition.active===false)return{ok:true,packageId,unchanged:true};
          const beforeTotal=total(draft,productId),previousPreferred=item.preferredPackageId||null;
          definition.active=false;
          if(previousPreferred===packageId)item.preferredPackageId=null;
          appendMovement(draft,op,{productId,packageId,kind:'package_definition_archived',quantityDeltaTicks:0,unit:item.baseUnit,beforeTotalTicks:beforeTotal,afterTotalTicks:total(draft,productId),reason:String(op.reason||'Packaging definition archived'),before:{package:clone(definition),preferredPackageId:previousPreferred},after:{package:clone(definition),preferredPackageId:item.preferredPackageId||null}});
          return{ok:true,packageId,preferredCleared:previousPreferred===packageId};
        });
      },
      replenish(op, productId, input) {
        return apply({ ...op, action: op?.action || 'inventory.receive' }, draft => {
          if (!assertModeAllowsStock(draft)) return resultError('INVENTORY_DISABLED', 'Inventory is disabled');
          const item = product(draft, productId); if (!item) return resultError('PRODUCT_NOT_FOUND', 'Product was not found');
          const balance = draft.balances[productId], before = total(draft, productId), beforeBreakdown = breakdown(draft, productId);
          const looseTicks = input.looseTicks ?? toTicks(input.looseQuantity ?? 0);
          if (!Number.isSafeInteger(looseTicks) || looseTicks < 0) return resultError('INVALID_QUANTITY', 'Received quantity is invalid');
          const packageCounts = input.packageCounts || {};
          if (draft.mode !== 'packaged' && Object.values(packageCounts).some(count => count > 0)) return resultError('MODE_REQUIRES_PACKAGED', 'Package receipt requires Packaged mode');
          for (const [packageId, count] of Object.entries(packageCounts)) {
            const definition = draft.packageDefinitions.find(pack => pack.id === packageId && pack.productId === productId && pack.active !== false);
            if (!definition || !Number.isSafeInteger(count) || count < 0) return resultError('INVALID_PACKAGE_COUNT', 'Received package counts must be whole, non-negative, and configured');
          }
          if (looseTicks === 0 && !Object.values(packageCounts).some(count => count > 0)) return resultError('EMPTY_RECEIPT', 'Enter a positive stock quantity');
          balance.looseTicks += looseTicks;
          for (const [packageId, count] of Object.entries(packageCounts)) balance.unopenedCounts[packageId] = (balance.unopenedCounts[packageId] || 0) + count;
          const after = total(draft, productId);
          appendMovement(draft, op, { productId, kind: 'replenishment', quantityDeltaTicks: after - before, unit: item.baseUnit, beforeTotalTicks: before, afterTotalTicks: after, reason: String(op.reason || 'Stock received'), before: beforeBreakdown, after: breakdown(draft, productId) });
          return { ok: true, productId, quantityDeltaTicks: after - before };
        });
      },
      openPackages(op, productId, selection) {
        return apply({ ...op, action: op?.action || 'inventory.openPackage' }, draft => {
          if (!requireActiveMode(draft)) return resultError('INVENTORY_DISABLED', 'Inventory is disabled');
          if (draft.mode !== 'packaged') return resultError('MODE_REQUIRES_PACKAGED', 'Package opening requires Packaged mode');
          const item = product(draft, productId); if (!item) return resultError('PRODUCT_NOT_FOUND', 'Product was not found');
          const balance = draft.balances[productId], before = total(draft, productId), beforeBreakdown = breakdown(draft, productId);
          const selected = normalizePackageCounts(selection);
          if (!selected || !Object.values(selected).some(count => count > 0)) return resultError('INVALID_PACKAGE_SELECTION', 'Select one or more unopened packages');
          let transferred = 0;
          const openings = [];
          for (const [packageId, count] of Object.entries(selected)) {
            const definition = draft.packageDefinitions.find(pack => pack.id === packageId && pack.productId === productId && pack.active !== false);
            if (!definition || balance.unopenedCounts[packageId] < count) return resultError('INSUFFICIENT_PACKAGES', 'Selected packages are unavailable');
            for (let index = 0; index < count; index++) {
              const beforeTotal = total(draft, productId), before = breakdown(draft, productId);
              balance.unopenedCounts[packageId]--;
              const fifoOrder = ++draft.nextOpenedSequence;
              const lot = { id: `${op.operationId}:opened:${fifoOrder}`, packageId, quantityTicks: definition.sizeTicks,
                openedAt: now(), fifoOrder, source: 'manual_open', operationId: op.operationId };
              balance.openedLots.push(lot);
              transferred += definition.sizeTicks;
              openings.push(clone(lot));
              appendMovement(draft, op, { productId, packageId, lotId: lot.id, kind: 'package_opening', quantityDeltaTicks: 0,
                transferredTicks: definition.sizeTicks, unit: item.baseUnit, beforeTotalTicks: beforeTotal, afterTotalTicks: total(draft, productId),
                reason: String(op.reason || 'Package opened'), before, after: breakdown(draft, productId) });
            }
          }
          return { ok: true, productId, openings, transferredTicks: transferred, totalTicks: total(draft, productId) };
        });
      },
      reconcilePackaging(op, productId, target) {
        return apply({ ...op, action: op?.action || 'inventory.reconcile' }, draft => {
          if (draft.mode !== 'packaged') return resultError('MODE_REQUIRES_PACKAGED', 'Packaging reconciliation requires Packaged mode');
          if (!String(op.reason || '').trim()) return resultError('REASON_REQUIRED', 'A reconciliation reason is required');
          const item = product(draft, productId); if (!item) return resultError('PRODUCT_NOT_FOUND', 'Product was not found');
          const balance = draft.balances[productId], before = total(draft, productId), beforeBreakdown = breakdown(draft, productId);
          const looseTicks = target.looseTicks ?? toTicks(target.looseQuantity ?? 0);
          const counts = normalizePackageCounts(target.packageCounts || {});
          const rawOpened = target.openedTicksByPackage ?? Object.fromEntries(Object.entries(target.openedQuantities || {}).map(([id, qty]) => [id, toTicks(qty)]));
          if (!Number.isSafeInteger(looseTicks) || looseTicks < 0 || !counts || !rawOpened || typeof rawOpened !== 'object') return resultError('INVALID_DISTRIBUTION', 'Loose, opened, and unopened quantities must be non-negative');
          if ([...Object.keys(counts), ...Object.keys(rawOpened)].some(id => !defs(draft, productId).some(definition => definition.id === id))) return resultError('INVALID_PACKAGE', 'Packaging reconciliation references an unknown package');
          for (const [id, ticks] of Object.entries(rawOpened)) if (!Number.isSafeInteger(ticks) || ticks < 0) return resultError('INVALID_DISTRIBUTION', 'Opened quantities must use valid base-unit precision');
          if (Object.entries(counts).some(([id, count]) => count > 0 && !defs(draft, productId).some(definition => definition.id === id && definition.active !== false))) return resultError('INVALID_PACKAGE', 'Inactive packaging cannot receive unopened stock');
          if (Object.entries(rawOpened).some(([id, ticks]) => ticks > 0 && !defs(draft, productId).some(definition => definition.id === id && definition.active !== false))) return resultError('INVALID_PACKAGE', 'Inactive packaging cannot receive opened stock');
          const after = looseTicks + defs(draft, productId).reduce((sum, def) => sum + def.sizeTicks * (counts[def.id] || 0) + (rawOpened[def.id] || 0), 0);
          if (after !== before) return resultError('TOTAL_MISMATCH', 'Packaging reconciliation must preserve total stock', { beforeTicks: before, afterTicks: after });
          balance.looseTicks = looseTicks;
          for (const definition of defs(draft, productId)) balance.unopenedCounts[definition.id] = counts[definition.id] || 0;
          balance.openedLots = [];
          for (const definition of defs(draft, productId)) {
            const quantityTicks = rawOpened[definition.id] || 0;
            if (!quantityTicks) continue;
            const fifoOrder = ++draft.nextOpenedSequence;
            balance.openedLots.push({ id: `${op.operationId}:reconciled:${definition.id}`, packageId: definition.id,
              quantityTicks, openedAt: null, fifoOrder, source: 'reconciliation', attributionBasis: 'owner_reconciliation' });
          }
          appendMovement(draft, op, { productId, kind: 'packaging_reconciliation', quantityDeltaTicks: 0, unit: item.baseUnit, beforeTotalTicks: before, afterTotalTicks: after, reason: String(op.reason).trim(), before: beforeBreakdown, after: breakdown(draft, productId) });
          return { ok: true, productId, totalTicks: after };
        });
      },
      adjust(op, productId, actual) {
        return apply({ ...op, action: op?.action || 'inventory.adjust' }, draft => {
          if (!assertModeAllowsStock(draft)) return resultError('INVENTORY_DISABLED', 'Inventory is disabled');
          if (!String(op.reason || '').trim()) return resultError('REASON_REQUIRED', 'A stock adjustment reason is required');
          const item = product(draft, productId); if (!item) return resultError('PRODUCT_NOT_FOUND', 'Product was not found');
          const balance = draft.balances[productId], before = total(draft, productId), beforeBreakdown = breakdown(draft, productId);
          const looseTicks = actual.looseTicks ?? toTicks(actual.looseQuantity ?? 0);
          const counts = normalizePackageCounts(actual.packageCounts || {});
          if (!Number.isSafeInteger(looseTicks) || looseTicks < 0 || !counts) return resultError('INVALID_DISTRIBUTION', 'Actual quantities must be non-negative and package counts whole');
          const rawOpened = actual.openedTicksByPackage ?? Object.fromEntries(Object.entries(actual.openedQuantities || {}).map(([id, qty]) => [id, toTicks(qty)]));
          if (!rawOpened || typeof rawOpened !== 'object' || [...Object.keys(counts), ...Object.keys(rawOpened)].some(id => !defs(draft, productId).some(definition => definition.id === id))) return resultError('INVALID_PACKAGE', 'Stock adjustment references an unknown package');
          for (const [id, ticks] of Object.entries(rawOpened)) if (!Number.isSafeInteger(ticks) || ticks < 0) return resultError('INVALID_DISTRIBUTION', 'Opened quantities must use valid base-unit precision');
          if (draft.mode !== 'packaged' && Object.values(counts).some(count => count > 0)) return resultError('MODE_REQUIRES_PACKAGED', 'Package distribution requires Packaged mode');
          for (const packageId of Object.keys(counts)) if (!draft.packageDefinitions.some(pack => pack.id === packageId && pack.productId === productId)) return resultError('INVALID_PACKAGE', 'Actual distribution references an unknown package');
          balance.looseTicks = looseTicks;
          for (const definition of defs(draft, productId)) balance.unopenedCounts[definition.id] = counts[definition.id] || 0;
          balance.openedLots = [];
          for (const definition of defs(draft, productId)) {
            const quantityTicks = rawOpened[definition.id] || 0;
            if (!quantityTicks) continue;
            const fifoOrder = ++draft.nextOpenedSequence;
            balance.openedLots.push({ id: `${op.operationId}:adjusted:${definition.id}`, packageId: definition.id,
              quantityTicks, openedAt: null, fifoOrder, source: 'stock_adjustment', attributionBasis: 'physical_count' });
          }
          const after = total(draft, productId);
          appendMovement(draft, op, { productId, kind: 'stock_adjustment', quantityDeltaTicks: after - before, unit: item.baseUnit, beforeTotalTicks: before, afterTotalTicks: after, reason: String(op.reason).trim(), before: beforeBreakdown, after: breakdown(draft, productId) });
          return { ok: true, productId, quantityDeltaTicks: after - before };
        });
      },
      consume(op, requestedPlan, selections = null, options = {}) {
        return apply({ ...op, action: op?.action || 'inventory.consume' }, draft => {
          if (draft.mode === 'disabled' || !draft.automaticDeduction) return { ok: true, status: 'skipped', plan: [] };
          const combined = new Map();
          for (const line of requestedPlan || []) {
            const item = product(draft, line.productId);
            const quantityTicks = line.quantityTicks ?? toTicks(line.quantity);
            if (!item || !Number.isSafeInteger(quantityTicks) || quantityTicks <= 0) return resultError('INVALID_CONSUMPTION_PLAN', 'Every consumption line must reference a product and a positive base-unit quantity');
            combined.set(line.productId, (combined.get(line.productId) || 0) + quantityTicks);
          }
          if (!combined.size) return resultError('EMPTY_CONSUMPTION_PLAN', 'Consumption plan is empty');
          const prepared = [];
          const deficits = [];
          const shortages = [];
          const packageOpenings = [];
          for (const [productId, quantityTicks] of combined) {
            const balance = draft.balances[productId], before = total(draft, productId);
            if (before < quantityTicks) {
              if (options.physicalStockConfirmed !== true) return resultError('INSUFFICIENT_STOCK', `Insufficient stock for ${product(draft, productId).name}`, { productId, requiredTicks: quantityTicks, availableTicks: before });
              shortages.push({productId,requiredTicks:quantityTicks,availableTicks:before,shortageTicks:quantityTicks-before});
            }
            const recordedUseTicks = Math.min(before, quantityTicks);
            const looseUse = Math.min(balance.looseTicks, recordedUseTicks);
            let need = recordedUseTicks - looseUse;
            const lots = [...balance.openedLots].sort((a,b) => a.fifoOrder-b.fifoOrder || String(a.id).localeCompare(String(b.id)));
            const lotUse = [];
            for (const lot of lots) {
              if (!need) break;
              const use = Math.min(lot.quantityTicks, need);
              if (use) lotUse.push({ lotId: lot.id, packageId: lot.packageId, quantityTicks: use });
              need -= use;
            }
            let selection = null;
            if (need > 0) {
              const available = availablePackages(draft, productId);
              const policy = draft.packageOpeningPolicy;
              const preferred = product(draft, productId).preferredPackageId;
              const preferredItem = available.find(pack => pack.id === preferred && pack.count > 0);
              const chosen = preferredItem ? selectPackages([preferredItem], need) : { ok:false };
              const submitted = normalizePackageCounts(selections?.[productId]?.packageCounts || selections?.[productId]);
              if (submitted && Object.values(submitted).some(count => count > 0)) selection = submitted;
              else if(policy==='remember-preferred'&&chosen.ok)selection=chosen.selection;
              else {
                const automaticSuggestion=selectPackages(available,need);
                const suggested = chosen.ok ? chosen.selection : (automaticSuggestion.ok ? automaticSuggestion.selection : {});
                if(!automaticSuggestion.ok){if(options.physicalStockConfirmed===true)selection=Object.fromEntries(available.filter(pack=>pack.count>0).map(pack=>[pack.id,pack.count]));else return resultError('INSUFFICIENT_PACKAGES', `Unopened packages cannot cover ${product(draft, productId).name}`, { productId, requiredTicks: need, packages: available });}
                if(!selection)deficits.push({ productId, needTicks: need, packages: available, policy, preferredPackageId: preferred || null,
                  suggestedSelection: suggested, rememberDefault: !preferred, reviewRequired:true });
              }
              if (selection) {
                let supplied = 0;
                for (const [packageId, count] of Object.entries(selection)) {
                  const definition = draft.packageDefinitions.find(pack => pack.id === packageId && pack.productId === productId && pack.active !== false);
                  if (!definition || !Number.isSafeInteger(count) || count < 0 || balance.unopenedCounts[packageId] < count) return resultError('INVALID_PACKAGE_SELECTION', 'The selected package distribution is unavailable', { productId });
                  supplied += definition.sizeTicks * count;
                }
                if (supplied < need) return resultError('INSUFFICIENT_PACKAGES', `Selected packages do not cover ${product(draft, productId).name}`, { productId, requiredTicks: need, suppliedTicks: supplied });
              }
            }
            prepared.push({ productId, quantityTicks:recordedUseTicks, requiredTicks:quantityTicks, looseUse, lotUse, need: recordedUseTicks-looseUse-lotUse.reduce((sum,line)=>sum+line.quantityTicks,0), selection, remember: selections?.[productId]?.remember === true });
          }
          if (deficits.length) return { ok: false, status: 'selection-required', code: 'PACKAGE_SELECTION_REQUIRED', message: 'Package selection is required', deficits };
          for (const item of prepared) {
            const balance = draft.balances[item.productId], p = product(draft, item.productId), beforeTotal = total(draft, item.productId), before = breakdown(draft, item.productId);
            const consumedLots = clone(item.lotUse);
            let openingConsumption = item.need;
            for (const [packageId, count] of Object.entries(item.selection || {})) for(let index=0;index<count;index++) {
              const definition = draft.packageDefinitions.find(pack => pack.id === packageId);
              const openingBefore = breakdown(draft,item.productId), openingTotal = total(draft,item.productId);
              balance.unopenedCounts[packageId]--;
              const fifoOrder=++draft.nextOpenedSequence, lot={id:`${op.operationId}:opened:${fifoOrder}`,packageId,quantityTicks:definition.sizeTicks,openedAt:now(),fifoOrder,source:'consumption',operationId:op.operationId};
              packageOpenings.push({productId:item.productId,packageId,label:definition.label,count:1});
              balance.openedLots.push(lot);
              appendMovement(draft, op, { productId:item.productId,packageId,lotId:lot.id,kind:'package_opening',quantityDeltaTicks:0,transferredTicks:definition.sizeTicks,unit:p.baseUnit,beforeTotalTicks:openingTotal,afterTotalTicks:total(draft,item.productId),reason:'Package opened for order consumption',before:openingBefore,after:breakdown(draft,item.productId),related:clone(op.related||{}) });
              const consumed=Math.min(openingConsumption,lot.quantityTicks);
              if(consumed){consumedLots.push({lotId:lot.id,packageId,quantityTicks:consumed});openingConsumption-=consumed;}
            }
            if(openingConsumption>0)return resultError('INSUFFICIENT_PACKAGES','Opened packages did not cover the planned consumption');
            if (item.remember && !p.preferredPackageId) {
              const selectedIds=Object.entries(item.selection||{}).filter(([,count])=>count>0).map(([id])=>id);
              if(selectedIds.length===1){p.preferredPackageId=selectedIds[0];appendMovement(draft,op,{productId:item.productId,packageId:selectedIds[0],kind:'package_preference_changed',quantityDeltaTicks:0,unit:p.baseUnit,beforeTotalTicks:total(draft,item.productId),afterTotalTicks:total(draft,item.productId),reason:'Attendant established preferred packaging',before:{preferredPackageId:null},after:{preferredPackageId:p.preferredPackageId}});}
            }
            const consumptionBeforeTotal = total(draft, item.productId), consumptionBefore = breakdown(draft, item.productId);
            if(item.looseUse)balance.looseTicks-=item.looseUse;
            for(const use of consumedLots){const lot=balance.openedLots.find(entry=>entry.id===use.lotId);if(!lot||lot.quantityTicks<use.quantityTicks)return resultError('OPENED_STOCK_CHANGED','Opened stock changed during consumption');lot.quantityTicks-=use.quantityTicks;}
            balance.openedLots=balance.openedLots.filter(lot=>lot.quantityTicks>0);
            item.committedAllocations=consumedLots;
            const totalConsumed=item.quantityTicks;
            if(totalConsumed)appendMovement(draft, op, { productId: item.productId, kind: 'consumption', quantityDeltaTicks: -totalConsumed, allocations:consumedLots, unit: p.baseUnit, beforeTotalTicks: consumptionBeforeTotal, afterTotalTicks: total(draft, item.productId), reason: String(op.reason || 'Order consumption'), before: consumptionBefore, after: breakdown(draft, item.productId), related: clone(op.related || {}) });
          }
          const exceptionRecords=shortages.map(shortage=>{
            const item=product(draft,shortage.productId),record={id:`${op.operationId}:exception:${shortage.productId}`,operationId:op.operationId,origin:clone(op.related||{}),productId:item.id,productName:item.name,category:item.category,unit:item.baseUnit,requiredTicks:shortage.requiredTicks,recordedAvailableTicks:shortage.availableTicks,recordedDeductionTicks:shortage.availableTicks,unaccountedTicks:shortage.shortageTicks,confirmedPhysicalAvailability:true,packagingObservation:clone(options.packagingObservations?.[item.id]||null),actor:String(op.actor||'Unknown'),timestamp:now(),status:'unresolved',resolution:null};
            draft.exceptions=draft.exceptions||[];draft.exceptions.push(record);return record;
          });
          return { ok: true, status: exceptionRecords.length?'applied_with_exception':'applied', plan: [...combined].map(([productId, quantityTicks]) => ({ productId, quantityTicks:prepared.find(item=>item.productId===productId)?.quantityTicks||0, requiredTicks:quantityTicks, recordedQuantityTicks:prepared.find(item=>item.productId===productId)?.quantityTicks||0, allocations: prepared.find(item=>item.productId===productId)?.committedAllocations||[] })), packageOpenings, exceptions:exceptionRecords };
        });
      },
      resolveException(op, exceptionId, { reason, linkedOperationIds = [] } = {}) {
        return apply({ ...op, action: op?.action || 'inventory.exception.resolve' }, draft => {
          const exception=(draft.exceptions||[]).find(item=>item.id===exceptionId);
          if(!exception)return resultError('EXCEPTION_NOT_FOUND','Inventory exception was not found');
          if(exception.status==='resolved')return resultError('EXCEPTION_ALREADY_RESOLVED','Inventory exception has already been resolved');
          if(!String(reason||'').trim())return resultError('REASON_REQUIRED','A resolution reason is required');
          const refs=[...new Set(linkedOperationIds||[])];
          if(refs.some(id=>!draft.operations[id]&&!draft.movements.some(movement=>movement.id===id)))return resultError('CORRECTION_REFERENCE_NOT_FOUND','A linked stock correction reference was not found');
          exception.status='resolved';exception.resolution={actor:String(op.actor||'Unknown'),timestamp:now(),reason:String(reason).trim(),linkedOperationIds:refs};
          return {ok:true,exceptionId,status:'resolved'};
        });
      },
      returnConsumption(op, originalOperationId) {
        return apply({ ...op, action: op?.action || 'inventory.return' }, draft => {
          if (!String(op.reason || '').trim()) return resultError('REASON_REQUIRED', 'A stock return reason is required');
          const original = draft.operations[originalOperationId];
          if (!original || original.action !== 'inventory.consume' || !['applied','applied_with_exception'].includes(original.result?.status)) return resultError('ORIGINAL_CONSUMPTION_NOT_FOUND', 'Original consumption was not found');
          if (original.returnedBy) return resultError('ALREADY_RETURNED', 'This consumption was already returned');
          const plan = original.result.plan || [];
          for (const line of plan) if (!product(draft, line.productId)) return resultError('PRODUCT_NOT_FOUND', `Returned stock product ${line.productId} was not found`);
          for (const line of plan) {
            if(!line.quantityTicks)continue;
            const p = product(draft, line.productId), balance = draft.balances[line.productId], before = total(draft, line.productId), beforeData = breakdown(draft, line.productId);
            const allocations=Array.isArray(line.allocations)?line.allocations:[];
            const allocated=allocations.reduce((sum,item)=>sum+item.quantityTicks,0);
            if(allocated>line.quantityTicks)return resultError('INVALID_RETURN_PLAN','Consumption allocation exceeds the recorded quantity');
            if(line.quantityTicks>allocated)balance.looseTicks+=line.quantityTicks-allocated;
            for(const allocation of allocations){
              if(!defs(draft,line.productId).some(definition=>definition.id===allocation.packageId)||!Number.isSafeInteger(allocation.quantityTicks)||allocation.quantityTicks<=0)return resultError('INVALID_RETURN_PLAN','Consumption package attribution is invalid');
              balance.openedLots.push({id:`${op.operationId}:returned:${balance.openedLots.length+1}`,packageId:allocation.packageId,quantityTicks:allocation.quantityTicks,openedAt:null,fifoOrder:++draft.nextOpenedSequence,source:'return',attributionBasis:'returned_consumption'});
            }
            appendMovement(draft, op, { productId: line.productId, kind: 'stock_return', quantityDeltaTicks: line.quantityTicks, unit: p.baseUnit, beforeTotalTicks: before, afterTotalTicks: total(draft, line.productId), reason: String(op.reason).trim(), before: beforeData, after: breakdown(draft, line.productId), related: { originalOperationId } });
          }
          original.returnedBy = op.operationId;
          original.returnedAt = now();
          return { ok: true, originalOperationId, returned: clone(plan) };
        });
      },
      returnConsumptions(op, originalOperationIds) {
        return apply({ ...op, action:op?.action||'inventory.return' }, draft => {
          if (!String(op.reason||'').trim()) return resultError('REASON_REQUIRED','A stock return reason is required');
          const ids=[...new Set(originalOperationIds||[])];
          if (!ids.length) return resultError('ORIGINAL_CONSUMPTION_NOT_FOUND','No consumption operations were selected');
          const originals=ids.map(operationId=>draft.operations[operationId]);
          if (originals.some(original=>!original||original.action!=='inventory.consume'||!['applied','applied_with_exception'].includes(original.result?.status))) return resultError('ORIGINAL_CONSUMPTION_NOT_FOUND','One or more original consumption operations were not found');
          if (originals.some(original=>original.returnedBy)) return resultError('ALREADY_RETURNED','One or more consumption operations were already returned');
          const combined=new Map();
          originals.forEach(original=>(original.result.plan||[]).forEach(line=>combined.set(line.productId,(combined.get(line.productId)||0)+line.quantityTicks)));
          for (const productId of combined.keys()) if(!product(draft,productId)) return resultError('PRODUCT_NOT_FOUND',`Returned stock product ${productId} was not found`);
          for (const [productId,quantityTicks] of combined) {
            const p=product(draft,productId),balance=draft.balances[productId],before=total(draft,productId),beforeData=breakdown(draft,productId);
            balance.looseTicks+=quantityTicks;
            appendMovement(draft,op,{productId,kind:'stock_return',quantityDeltaTicks:quantityTicks,unit:p.baseUnit,beforeTotalTicks:before,afterTotalTicks:total(draft,productId),reason:String(op.reason).trim(),before:beforeData,after:breakdown(draft,productId),related:{originalOperationIds:ids}});
          }
          originals.forEach(original=>{original.returnedBy=op.operationId;original.returnedAt=now();});
          return {ok:true,originalOperationIds:ids,returned:[...combined].map(([productId,quantityTicks])=>({productId,quantityTicks}))};
        });
      },
      returnConsumptionPlans(op, sources) {
        return apply({ ...op, action:op?.action||'inventory.return' }, draft => {
          if (!String(op.reason||'').trim()) return resultError('REASON_REQUIRED','A stock return reason is required');
          if (!Array.isArray(sources)||!sources.length) return resultError('ORIGINAL_CONSUMPTION_NOT_FOUND','No consumption plans were selected');
          const combined=new Map();
          for (const source of sources) {
            if (!source?.originId || draft.returnedConsumptions?.[source.originId]) return resultError('ALREADY_RETURNED','A consumption plan was already returned');
            const original=draft.operations[source.originId];
            const lines=original?.action==='inventory.consume'&&['applied','applied_with_exception'].includes(original.result?.status)?(original.result.plan||[]):source.plan;
            if (!Array.isArray(lines)||!lines.length) return resultError('ORIGINAL_CONSUMPTION_NOT_FOUND',`Consumption plan ${source.originId} is unavailable`);
            for (const line of lines) {
              const productId=line.productId, quantityTicks=line.quantityTicks??toTicks(line.qty);
              if(quantityTicks===0)continue;
              if (!product(draft,productId)||!Number.isSafeInteger(quantityTicks)||quantityTicks<=0) return resultError('INVALID_RETURN_PLAN','A returned quantity is invalid');
              const entry=combined.get(productId)||{quantityTicks:0,allocations:[]};entry.quantityTicks+=quantityTicks;entry.allocations.push(...(Array.isArray(line.allocations)?line.allocations:[]));combined.set(productId,entry);
            }
          }
          for (const [productId,entry] of combined) {
            const quantityTicks=entry.quantityTicks,p=product(draft,productId),balance=draft.balances[productId],before=total(draft,productId),beforeData=breakdown(draft,productId),allocated=entry.allocations.reduce((sum,line)=>sum+line.quantityTicks,0);
            if(allocated>quantityTicks)return resultError('INVALID_RETURN_PLAN','Consumption allocations exceed the recorded return quantity');
            if(quantityTicks===0)continue;
            balance.looseTicks+=quantityTicks-allocated;
            for(const allocation of entry.allocations){if(!defs(draft,productId).some(definition=>definition.id===allocation.packageId)||!Number.isSafeInteger(allocation.quantityTicks)||allocation.quantityTicks<=0)return resultError('INVALID_RETURN_PLAN','Returned package attribution is invalid');balance.openedLots.push({id:`${op.operationId}:returned:${balance.openedLots.length+1}`,packageId:allocation.packageId,quantityTicks:allocation.quantityTicks,openedAt:null,fifoOrder:++draft.nextOpenedSequence,source:'return',attributionBasis:'returned_consumption'});}
            appendMovement(draft,op,{productId,kind:'stock_return',quantityDeltaTicks:quantityTicks,unit:p.baseUnit,beforeTotalTicks:before,afterTotalTicks:total(draft,productId),reason:String(op.reason).trim(),before:beforeData,after:breakdown(draft,productId),related:{sourceIds:sources.map(x=>x.originId)}});
          }
          draft.returnedConsumptions=draft.returnedConsumptions||{};
          for (const source of sources) { draft.returnedConsumptions[source.originId]=op.operationId;const original=draft.operations[source.originId];if(original){original.returnedBy=op.operationId;original.returnedAt=now();} }
          return {ok:true,sourceIds:sources.map(x=>x.originId),returned:[...combined].map(([productId,entry])=>({productId,quantityTicks:entry.quantityTicks}))};
        });
      },
      setMode(op, nextMode) {
        return apply({ ...op, action: op?.action || 'inventory.configure' }, draft => {
          if (!MODES.has(nextMode)) return resultError('INVALID_MODE', 'Choose Disabled, Basic, or Packaged');
          if (draft.mode === nextMode) return { ok: true, mode: nextMode, unchanged: true };
          const previousEffectiveMode = draft.mode === 'disabled' ? draft.resumeMode : draft.mode;
          if (nextMode === 'disabled') draft.resumeMode = draft.mode;
          if (nextMode === 'basic' && previousEffectiveMode === 'packaged') {
            for (const item of draft.products) {
              const balance = draft.balances[item.id];
              balance.looseTicks = total(draft, item.id);
              balance.openedLots = [];
              for (const definition of defs(draft, item.id)) balance.unopenedCounts[definition.id] = 0;
            }
          }
          if (draft.mode === 'disabled' && nextMode !== 'disabled') delete draft.resumeMode;
          draft.mode = nextMode;
          for (const item of draft.products) appendMovement(draft, op, { productId: item.id, kind: 'inventory_mode_conversion', quantityDeltaTicks: 0, unit: item.baseUnit, beforeTotalTicks: total(data, item.id), afterTotalTicks: total(draft, item.id), reason: `Inventory mode changed to ${nextMode}`, before: breakdown(data, item.id), after: breakdown(draft, item.id) });
          return { ok: true, mode: nextMode };
        });
      }
    };
    const invalid = validateInventory(data);
    if (invalid) throw new TypeError(invalid);
    return api;
  }

  function normalizePackageCounts(counts) {
    if (!counts || typeof counts !== 'object' || Array.isArray(counts)) return null;
    const result = {};
    for (const [id, count] of Object.entries(counts)) {
      if (!Number.isSafeInteger(count) || count < 0) return null;
      result[id] = count;
    }
    return result;
  }

  function legacyBalance(product, inventory, containers) {
    const rawUnit = product.unit || product.baseUnit;
    const unit = ({ml:'mL',ML:'mL',L:'mL',kg:'g',gram:'g',grams:'g',pcs:'pc',piece:'pc',pieces:'pc',servings:'serving'}[rawUnit] || rawUnit);
    if (!UNITS.has(unit)) throw new Error(`Unsupported legacy base unit for product ${product.id}`);
    const managed = product.packagedModeManaged === true;
    const rawPackages = Array.isArray(product.packages) ? product.packages : [];
    const validPackages = rawPackages.map(pack => {
      const size = pack.sizeBase ?? pack.sizeMl;
      const sizeTicks = toTicks(size);
      const count = pack.unopenedCount ?? 0;
      const opened = pack.openedQty ?? pack.openedRemainingMl ?? 0;
      const openedTicks = toTicks(opened);
      if (!Number.isSafeInteger(sizeTicks) || sizeTicks <= 0 || !Number.isSafeInteger(count) || count < 0 || openedTicks === null) throw new Error(`Invalid legacy package data for ${product.id}/${pack.id}`);
      return { pack, sizeTicks, count, openedTicks };
    });
    let containerTicks = 0;
    for (const container of containers.filter(item => item.productId === product.id)) {
      if (unit !== 'mL') throw new Error(`Legacy container has incompatible unit for ${product.id}`);
      const ticks = toTicks(container.qtyMl);
      if (ticks === null) throw new Error(`Invalid legacy container quantity for ${product.id}/${container.id}`);
      containerTicks += ticks;
    }
    let stockRaw = product.stockQty ?? product.stockPc ?? product.stock ?? 0;
    if (rawUnit === 'L') stockRaw = Number(stockRaw) * 1000;
    if (rawUnit === 'kg') stockRaw = Number(stockRaw) * 1000;
    const stockTicks = toTicks(stockRaw);
    if (stockTicks === null) throw new Error(`Invalid legacy loose quantity for ${product.id}`);
    let packageTotal = validPackages.reduce((sum, item) => sum + item.sizeTicks * item.count + item.openedTicks, 0);
    let looseTicks = 0;
    if (managed) looseTicks = stockTicks + containerTicks;
    else if (unit === 'mL') looseTicks = containerTicks;
    else looseTicks = stockTicks;
    const total = looseTicks + validPackages.reduce((sum, item) => sum + item.sizeTicks * item.count + item.openedTicks, 0);
    const explicitGeneratedPackage = rawPackages.length > 0 && rawPackages.every(item =>
      String(item.id || '').startsWith(`basic-stock-${product.id}`) ||
      (String(item.id || '') === `${product.id}-pkg` && String(item.label || '') === '5 L package'));
    const packagingIsPhysical = inventory.mode === 'advanced' || inventory.mode === 'packaged';
    const preserveCounts = inventory.mode !== 'basic' && !explicitGeneratedPackage;
    if (preserveCounts) return { unit, totalTicks: total, looseTicks, packages: validPackages };
    return { unit, totalTicks: total, looseTicks: total, packages: validPackages.map(item => ({ ...item, count: 0, openedTicks: 0 })) };
  }

  function migrateLegacyInventory(legacy) {
    try {
      if (!legacy || typeof legacy !== 'object' || !Array.isArray(legacy.products)) throw new Error('Legacy inventory has no product list');
      const mode = legacy.mode || 'basic';
      if (!['disabled', 'basic', 'packaged', 'advanced'].includes(mode)) throw new Error(`Unknown legacy inventory mode: ${mode}`);
      const mappedMode = mode === 'advanced' ? 'packaged' : mode;
      const output = emptyInventory({ mode: mappedMode, automaticDeduction: legacy.automaticDeduction, packageOpeningPolicy: legacy.packageOpeningPolicy });
      const productIds = new Set(), packageIds = new Set();
      const containers = Array.isArray(legacy.containers) ? legacy.containers : [];
      for (const container of containers) {
        if (!productIds.has(String(container.productId || '')) && !legacy.products.some(item => String(item?.id || '') === String(container.productId || ''))) {
          throw new Error(`Container ${container.id || '(unknown)'} references a missing product; quantity requires owner review`);
        }
      }
      for (const old of legacy.products) {
        const id = String(old?.id || '');
        if (!id || productIds.has(id)) throw new Error(`Duplicate or missing legacy product ID: ${id || '(empty)'}`);
        productIds.add(id);
        const balance = legacyBalance(old, legacy, containers);
        const low = toTicks(old.reorderAt ?? 0);
        const approaching = toTicks(old.approachingLowAt ?? old.reorderAt ?? 0);
        if (low === null || approaching === null) throw new Error(`Invalid stock threshold for ${id}`);
        output.products.push({
          id,
          name: String(old.name || id),
          category: String(old.categoryLabel || old.type || 'Other'),
          baseUnit: balance.unit,
          lowStockTicks: low,
          approachingLowTicks: Math.max(low, approaching),
          active: old.archived !== true,
          preferredPackageId: old.preferredPackageId || old.defaultPackageId || null,
          ...(old.archived ? { archivedAt: old.archivedAt || null } : {}),
          consumption: clone(old.consumptionRule || old.basicUsagePerLoad || old.usagePerLoad || null),
          pricing: clone(old.pricing || null)
        });
        const counts = {};
        for (const item of balance.packages) {
          const packageId = String(item.pack.id || '');
          if (!packageId || packageIds.has(packageId)) throw new Error(`Duplicate or missing legacy package ID for ${id}`);
          packageIds.add(packageId);
          output.packageDefinitions.push({ id: packageId, productId: id, label: String(item.pack.label || item.pack.name || `${fromTicks(item.sizeTicks)} ${balance.unit}`), sizeTicks: item.sizeTicks, active: true });
          counts[packageId] = item.count;
        }
        const migratedProduct=output.products.find(item=>item.id===id);
        if(migratedProduct.preferredPackageId&&!output.packageDefinitions.some(definition=>definition.id===migratedProduct.preferredPackageId&&definition.productId===id)){
          output.migrations.push({id:`invalid-preference:${id}`,type:'invalid_preferred_package_cleared',productId:id,originalPackageId:migratedProduct.preferredPackageId,reason:'Legacy preferred packaging did not match a product package definition'});
          migratedProduct.preferredPackageId=null;
        }
        const openedLots=[];
        for(const item of balance.packages){
          if(!item.openedTicks)continue;
          const fifoOrder=++output.nextOpenedSequence;
          openedLots.push({id:`legacy-opened:${id}:${item.pack.id}`,packageId:String(item.pack.id),quantityTicks:item.openedTicks,openedAt:null,fifoOrder,source:'legacy_migration',attributionBasis:'legacy_package_record'});
        }
        output.balances[id] = { looseTicks: balance.looseTicks, unopenedCounts: counts, openedLots };
      }
      // Keep exact historical objects as read-only compatibility records. They are
      // not used in current balance calculations and are never rewritten.
      output.legacyMovements = clone(Array.isArray(legacy.movements) ? legacy.movements : []);
      output.legacy = {
        sourceMode: mode,
        originalModeMappedTo: mappedMode,
        inventoryDefaults: clone(legacy.defaults || {}),
        migrationAt: Date.now(),
        migrationVersion: 1
      };
      for (const product of output.products) {
        const migratedTotal = totalTicks(output, product.id);
        if (migratedTotal > 0) output.movements.push({
          id:`inventory-migration-v1:${product.id}`, operationId:`inventory-migration-v1:${product.id}`,
          timestamp:output.legacy.migrationAt, actor:'Migration', productId:product.id,
          productName:product.name, kind:'opening_balance', quantityDeltaTicks:migratedTotal,
          unit:product.baseUnit, beforeTotalTicks:0, afterTotalTicks:migratedTotal,
          reason:'Verified opening balance migrated from legacy inventory'
        });
      }
      const error = validateInventory(output);
      if (error) throw new Error(error);
      const products = output.products.map(item => ({ id: item.id, beforeTicks: legacyBalance(legacy.products.find(old => String(old.id) === item.id), legacy, containers).totalTicks, afterTicks: totalTicks(output, item.id) }));
      const mismatches = products.filter(item => item.beforeTicks !== item.afterTicks);
      if (mismatches.length) throw new Error(`Legacy balance reconciliation failed for ${mismatches.map(item => item.id).join(', ')}`);
      return { ok: true, inventory: output, report: { sourceMode: mode, targetMode: mappedMode, products, preservedLegacyMovements: output.legacyMovements.length } };
    } catch (error) {
      return { ok: false, code: 'LEGACY_MIGRATION_AMBIGUOUS', message: error.message, inventory: clone(legacy) };
    }
  }

  return { MODES: [...MODES], UNITS: [...UNITS], SCALE, toTicks, fromTicks, emptyInventory, totalTicks, validateInventory, selectPackages, createEngine, migrateInventoryModelV1ToV2, migrateLegacyInventory };
});
