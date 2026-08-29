/**
 * WARD // INTERNAL OPERATIONS NETWORK (ВАРТА // SIRCAA)
 * Operational Terminal Controller with Loner Reputation & Tier Multipliers
 */

/* ============================================================================
   TIER DEFINITIONS — controla quais categorias e limites de preço cada tier libera
   ============================================================================ */
const TIER_CONFIG = {
  base: {
    label: 'OFICIAL WARD',
    multiplier: 1,
    description: 'Preço Base (1x) — Acesso completo ao estoque WARD',
    // Sem restrições de categoria ou preço para membros WARD
    allowedRules: null
  },
  tier1: {
    label: 'TIER 1 (50~99 REP)',
    multiplier: 3,
    description: 'Preço: 3x (300%)',
    allowedRules: [
      { categories: ['Pistolas', 'Facas', 'Medicinas'], maxPrice: null },
      { categories: ['Filtros'], maxPrice: null, generation: 1 }
    ],
    allowedCategories: ['Pistolas', 'Facas', 'Medicinas']
  },
  tier2: {
    label: 'TIER 2 (100~299 REP)',
    multiplier: 2,
    description: 'Preço: 2x (200%)',
    allowedCategories: ['Pistolas', 'Facas', 'Medicinas', 'Submetralhadoras', 'Máscaras', 'Mochilas'],
    allowedWithLimit: [
      { categories: ['Espingardas'], maxPrice: 5000 },
      { categories: ['Capacetes'], maxPrice: 4000 },
      { categories: ['Trajes Loners'], maxPrice: 4000 }
    ]
  },
  tier3: {
    label: 'TIER 3 (300~499 REP)',
    multiplier: 1.75,
    description: 'Preço: +75% (1.75x)',
    allowedCategories: ['Pistolas', 'Facas', 'Medicinas', 'Submetralhadoras', 'Máscaras', 'Mochilas', 'Rifles', 'Granadas'],
    allowedWithLimit: [
      { categories: ['Espingardas'], maxPrice: 5000 },
      { categories: ['Fuzis'], maxPrice: 13000 },
      { categories: ['Capacetes', 'Trajes Loners'], maxPrice: 5000 },
      // Kits para reparos exceto Tipo D (25000)
      { categories: ['Kits para Reparos'], maxPrice: 24999 }
    ]
  },
  tier4: {
    label: 'TIER 4 (500~999 REP)',
    multiplier: 1.5,
    description: 'Preço: +50% (1.5x)',
    allowedCategories: ['Pistolas', 'Facas', 'Medicinas', 'Submetralhadoras', 'Máscaras', 'Mochilas', 'Rifles', 'Kits para Reparos', 'Capacetes', 'Trajes Loners', 'Granadas'],
    allowedWithLimit: [
      { categories: ['Espingardas'], maxPrice: 20000 },
      { categories: ['Fuzis'], maxPrice: 15000 }
    ]
  },
  tier5: {
    label: 'TIER 5 (1000+ REP)',
    multiplier: 1.25,
    description: 'Preço: +25% (1.25x)',
    allowedCategories: ['Pistolas', 'Facas', 'Medicinas', 'Submetralhadoras', 'Máscaras', 'Mochilas', 'Rifles', 'Kits para Reparos', 'Capacetes', 'Trajes Loners', 'Granadas', 'Espingardas', 'Fuzis', 'Miras'],
    allowedWithLimit: []
  }
};

const TIER_GUIDELINE_TEXTS = {
  tier1: 'Pistolas, Facas, Medicinas e Filtro de 1ª geração.',
  tier2: 'Pistolas, Submetralhadoras, Espingardas (até 5k), Facas, Medicinas, Utensílios, Capacetes (até 4k), Coletes (4k), Máscaras, Filtros (até 2ª geração) e Mochilas.',
  tier3: 'Pistolas, Submetralhadoras, Espingardas (até 5k), Fuzis (até 13k), Rifle SKS, Facas, Anexos, Medicinas, Utensílios, Kits para reparo (EXCETO D), Capacetes (até 5k), Coletes (até 5k), Máscaras, Filtros (até 4ª geração) e Mochilas.',
  tier4: 'Pistolas, Submetralhadoras, Espingardas (até 20k), Fuzis (até 15k), Rifle SKS, Facas, Anexos, Medicinas, Utensílios, Kits para reparo (todos), Capacetes (todos), Coletes (todos), Máscaras, Filtros e Mochilas.',
  tier5: 'Pistolas, Submetralhadoras, Espingardas, Fuzis, Rifle SKS, Facas, Anexos, Medicinas, Utensílios, Kits para reparo, Capacetes, Coletes, Máscaras, Filtros, Mochilas e Miras.'
};

/* ============================================================================
   MAIN TERMINAL CLASS
   ============================================================================ */
class WardCommandTerminal {
  constructor() {
    this.craftingData = [];
    this.vendorsData = [];
    this.wardPricesData = [];
    this.personnelData = [];
    this.documentsData = [];

    this.activeSection = 'dashboard';
    this.selectedStationId = null;
    this.selectedVendorId = null;
    this.selectedLonerTier = 'base';
    this.selectedVendorCategory = 'TODOS'; // category filter for vendor
    this.searchQuery = '';
  }

  async init() {
    this.startClock();
    await this.loadAllDatasets();
    this.setupSidebarNavigation();
    this.setupTacticalSearch();
    this.handleRouting();
    window.addEventListener('hashchange', () => this.handleRouting());
  }

  startClock() {
    const clockEl = document.getElementById('terminal-clock');
    const tick = () => {
      if (clockEl) clockEl.textContent = new Date().toLocaleTimeString('pt-BR', { hour12: false });
    };
    tick();
    setInterval(tick, 1000);
  }

  async loadAllDatasets() {
    try {
      const [craftRes, vendRes, wardRes, persRes, docRes] = await Promise.all([
        fetch('data/crafting.json'),
        fetch('data/vendors.json'),
        fetch('data/ward_prices.json'),
        fetch('data/personnel.json'),
        fetch('data/documents.json')
      ]);
      this.craftingData = await craftRes.json();
      this.vendorsData = await vendRes.json();
      this.wardPricesData = await wardRes.json();
      this.personnelData = await persRes.json();
      this.documentsData = await docRes.json();

      if (this.craftingData.length > 0) this.selectedStationId = this.craftingData[0].id;
      if (this.vendorsData.length > 0) this.selectedVendorId = this.vendorsData[0].id;
    } catch (err) {
      console.error('Falha de enlace com o banco de dados WARD:', err);
    }
  }

  formatRoubles(val) {
    if (val === null || val === undefined || isNaN(val)) return '₽ 0';
    return `₽ ${Number(val).toLocaleString('pt-BR')}`;
  }

  normalize(str) {
    if (!str) return '';
    return str.toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  setupSidebarNavigation() {
    document.querySelectorAll('.nav-link-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const section = e.currentTarget.getAttribute('data-section');
        if (section) window.location.hash = section;
      });
    });
  }

  setupTacticalSearch() {
    const input = document.getElementById('stage-search-input');
    input?.addEventListener('input', (e) => {
      this.searchQuery = e.target.value;
      this.renderCurrentView();
    });
  }

  handleRouting() {
    const hash = window.location.hash.replace('#', '').trim();
    const validSections = ['dashboard', 'crafting', 'vendors', 'ward-prices', 'map', 'personnel', 'documents'];
    this.activeSection = validSections.includes(hash) ? hash : 'dashboard';

    document.querySelectorAll('.nav-link-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-section') === this.activeSection);
    });
    document.querySelectorAll('.stage-view-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === `view-${this.activeSection}`);
    });

    this.renderCurrentView();
  }

  renderCurrentView() {
    switch (this.activeSection) {
      case 'dashboard':   this.renderDashboard();   break;
      case 'crafting':    this.renderCrafting();     break;
      case 'vendors':     this.renderVendors();      break;
      case 'ward-prices': this.renderWardPrices();   break;
      case 'map':         this.renderTacticalMap();  break;
      case 'personnel':   this.renderPersonnel();    break;
      case 'documents':   this.renderDocuments();    break;
    }
  }

  /* ==========================================================================
     TIER HELPERS
     ========================================================================== */

  /** Returns true if item is available for sale at the given tier */
  isItemAllowedAtTier(item, tier) {
    if (tier === 'base') return true;
    if (item.noLoner === true) return false;

    const cfg = TIER_CONFIG[tier];
    if (!cfg) return false;

    const cat = item.category;
    const price = item.price;

    // Check unconditionally allowed categories
    if (cfg.allowedCategories && cfg.allowedCategories.includes(cat)) return true;

    // Check categories with price limits
    if (cfg.allowedWithLimit) {
      for (const rule of cfg.allowedWithLimit) {
        if (rule.categories.includes(cat)) {
          if (rule.maxPrice === null || price <= rule.maxPrice) return true;
          return false; // category matches but price exceeds limit
        }
      }
    }

    return false;
  }

  calculateLonerPrice(basePrice, tier) {
    const cfg = TIER_CONFIG[tier];
    if (!cfg || cfg.multiplier === 1) return basePrice;
    return Math.round(basePrice * cfg.multiplier);
  }

  isWardVendor(vendorId) {
    return vendorId === 'ward-sul' || vendorId === 'ward-norte' || vendorId.startsWith('ward-');
  }

  /* ==========================================================================
     1. COMMAND DASHBOARD
     ========================================================================== */
  renderDashboard() {
    const totalOpsEl = document.getElementById('dash-active-ops');
    const totalPersEl = document.getElementById('dash-personnel-count');
    const totalSuppliesEl = document.getElementById('dash-supplies-count');

    if (totalOpsEl) totalOpsEl.textContent = '14';
    if (totalPersEl) totalPersEl.textContent = this.personnelData.length || '4';
    if (totalSuppliesEl) {
      const craftCount = this.craftingData.reduce((acc, s) => acc + (s.recipes?.length || 0), 0);
      totalSuppliesEl.textContent = craftCount;
    }
  }

  /* ==========================================================================
     2. CRAFTING
     ========================================================================== */
  renderCrafting() {
    const tabsContainer = document.getElementById('crafting-station-tabs');
    const bannerContainer = document.getElementById('crafting-station-banner');
    const gridContainer = document.getElementById('crafting-recipes-grid');
    if (!tabsContainer || !gridContainer) return;

    tabsContainer.innerHTML = this.craftingData.map(station => {
      const active = station.id === this.selectedStationId ? 'active' : '';
      return `
        <button class="station-tab-btn ${active}" data-station="${station.id}">
          <i class="fas fa-hammer"></i> ${station.name} [${station.recipes?.length || 0}]
        </button>
      `;
    }).join('');

    tabsContainer.querySelectorAll('.station-tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.selectedStationId = e.currentTarget.getAttribute('data-station');
        this.renderCrafting();
      });
    });

    const currentStation = this.craftingData.find(s => s.id === this.selectedStationId) || this.craftingData[0];
    if (!currentStation) return;

    if (bannerContainer) {
      bannerContainer.innerHTML = `
        <div style="font-size:1.1rem; font-weight:800; color:#fff; margin-bottom:0.25rem;">
          <i class="fas fa-industry" style="color:var(--ward-orange);"></i> ${currentStation.name}
        </div>
        <div style="font-size:0.8rem; color:var(--text-muted);">
          <strong>LOCALIZAÇÃO:</strong> ${currentStation.location} &bull; SISTEMA DE MONTAGEM E MANUTENÇÃO WARD
        </div>
      `;
    }

    const q = this.normalize(this.searchQuery);
    const filtered = (currentStation.recipes || []).filter(recipe => {
      if (!q) return true;
      return this.normalize(recipe.name).includes(q)
        || this.normalize(recipe.category).includes(q)
        || (recipe.materials || []).some(m => this.normalize(m.name).includes(q));
    });

    if (filtered.length === 0) {
      gridContainer.innerHTML = `
        <div style="grid-column:1/-1; text-align:center; padding:3rem; color:var(--text-dim);">
          [ NENHUMA RECEITA CORRESPONDE AO PARÂMETRO ]
        </div>
      `;
      return;
    }

    gridContainer.innerHTML = filtered.map(recipe => `
      <div class="recipe-spec-card">
        <div>
          <div class="recipe-card-top">
            <div>
              <div class="recipe-output-title">${recipe.outputQuantity > 1 ? `${recipe.outputQuantity}x ` : ''}${recipe.name}</div>
              <span class="recipe-category-pill">${recipe.category}</span>
            </div>
            <i class="fas fa-cube" style="color:var(--text-dim);"></i>
          </div>
          <div style="font-size:0.75rem; color:var(--text-dim); text-transform:uppercase; margin-bottom:0.45rem;">Materiais de Montagem:</div>
          <ul class="recipe-mat-list">
            ${(recipe.materials || []).map(mat => `
              <li class="recipe-mat-row">
                <span>${mat.name}</span>
                <span class="mat-qty-box">${mat.quantity}x</span>
              </li>
            `).join('')}
          </ul>
        </div>
      </div>
    `).join('');
  }

  /* ==========================================================================
     3. VENDORS — with Tier filtering + Category filter bar
     ========================================================================== */
  renderVendors() {
    const cardsContainer = document.getElementById('vendors-selector-cards');
    const tableContainer = document.getElementById('vendors-inventory-table');
    if (!cardsContainer || !tableContainer) return;

    // Vendor card selector
    cardsContainer.innerHTML = this.vendorsData.map(v => {
      const active = v.id === this.selectedVendorId ? 'active' : '';
      return `
        <div class="vendor-unit-card ${active}" data-vendor="${v.id}">
          <div class="vendor-unit-title"><i class="fas fa-shield-halved" style="color:var(--ward-orange);"></i> ${v.name}</div>
          <div class="vendor-unit-role">${v.role}</div>
        </div>
      `;
    }).join('');

    cardsContainer.querySelectorAll('.vendor-unit-card').forEach(card => {
      card.addEventListener('click', (e) => {
        this.selectedVendorId = e.currentTarget.getAttribute('data-vendor');
        this.selectedVendorCategory = 'TODOS'; // reset category filter when switching vendors
        this.renderVendors();
      });
    });

    const currentVendor = this.vendorsData.find(v => v.id === this.selectedVendorId) || this.vendorsData[0];
    if (!currentVendor) return;

    const isWard = this.isWardVendor(currentVendor.id);
    const tier = isWard ? this.selectedLonerTier : 'base';

    // Step 1: filter by tier (hide unavailable items for loner tiers)
    const tierFiltered = (currentVendor.items || []).filter(it => this.isItemAllowedAtTier(it, tier));

    // Step 2: collect unique categories from tier-filtered list
    const allCategories = ['TODOS', ...new Set(tierFiltered.map(it => it.category))];

    // Step 3: apply category filter
    const catFiltered = tierFiltered.filter(it =>
      this.selectedVendorCategory === 'TODOS' || it.category === this.selectedVendorCategory
    );

    // Step 4: apply text search
    const q = this.normalize(this.searchQuery);
    const finalItems = catFiltered.filter(it => {
      if (!q) return true;
      return this.normalize(it.name).includes(q) || this.normalize(it.category).includes(q);
    });

    // --- Render ---
    tableContainer.innerHTML = `
      <div style="padding:1.25rem 1.25rem 1rem; background:var(--ward-inset); border-bottom:1px solid var(--ward-border);">
        <h3 style="font-size:1.2rem; font-weight:800; color:#fff; margin-bottom:0.25rem;">
          <i class="fas fa-warehouse" style="color:var(--ward-orange);"></i> ${currentVendor.name}
        </h3>
        <div style="font-size:0.8rem; color:var(--ward-orange-bright);">
          <i class="fas fa-location-dot"></i> ${currentVendor.location}
        </div>
      </div>

      ${isWard ? this._renderTierPanel() : ''}

      <!-- Category Filter Bar -->
      <div class="category-filter-bar" id="vendor-cat-filter">
        ${allCategories.map(cat => `
          <button class="cat-filter-btn ${cat === this.selectedVendorCategory ? 'active' : ''}" data-cat="${cat}">
            ${cat}
          </button>
        `).join('')}
      </div>

      <!-- Summary row -->
      <div class="vendor-summary-row">
        ${isWard && tier !== 'base'
          ? `<span style="color:var(--ward-orange);">
              <i class="fas fa-user-tag"></i>
              MOSTRANDO APENAS ITENS LIBERADOS PARA ${TIER_CONFIG[tier].label}
            </span>`
          : '<span style="color:var(--text-dim);">TODOS OS ITENS DISPONÍVEIS</span>'
        }
        <span style="color:var(--text-dim);">${finalItems.length} ITEM(NS) LISTADO(S)</span>
      </div>

      <table class="ward-military-table">
        <thead>
          <tr>
            <th>Item / Equipamento</th>
            <th>Categoria</th>
            <th style="text-align:right;">
              ${tier === 'base'
                ? 'Preço Base (₽)'
                : `Preço Loner [${TIER_CONFIG[tier].label}] (₽)`}
            </th>
          </tr>
        </thead>
        <tbody>
          ${finalItems.length === 0 ? `
            <tr>
              <td colspan="3" style="text-align:center; padding:2.5rem; color:var(--text-dim);">
                [ NENHUM ITEM DISPONÍVEL PARA ESTE TIER / CATEGORIA ]
              </td>
            </tr>
          ` : finalItems.map(it => {
            const finalPrice = this.calculateLonerPrice(it.price, tier);
            return `
              <tr>
                <td style="font-weight:700; color:#ffffff;">${it.name}</td>
                <td><span class="recipe-category-pill">${it.category}</span></td>
                <td class="rouble-price-tag" style="text-align:right;">
                  ${this.formatRoubles(finalPrice)}
                  ${tier !== 'base'
                    ? `<div style="font-size:0.7rem; color:var(--text-dim); font-weight:normal;">Base: ${this.formatRoubles(it.price)}</div>`
                    : ''}
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;

    // Bind tier button events
    tableContainer.querySelectorAll('.tier-selector-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.selectedLonerTier = e.currentTarget.getAttribute('data-tier');
        this.selectedVendorCategory = 'TODOS'; // reset category when changing tier
        this.renderVendors();
      });
    });

    // Bind category filter button events
    tableContainer.querySelectorAll('.cat-filter-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.selectedVendorCategory = e.currentTarget.getAttribute('data-cat');
        this.renderVendors();
      });
    });
  }

  _renderTierPanel() {
    const tier = this.selectedLonerTier;
    return `
      <div class="loner-tier-control-panel">
        <div class="loner-tier-label">
          <i class="fas fa-user-tag" style="color:var(--ward-orange);"></i>
          <span>CLASSIFICAÇÃO DE REPUTAÇÃO LONER — AJUSTE O TIER DO COMPRADOR:</span>
        </div>

        <div class="loner-tier-buttons-grid">
          ${['base', 'tier1', 'tier2', 'tier3', 'tier4', 'tier5'].map(t => `
            <button class="tier-selector-btn ${tier === t ? 'active' : ''}" data-tier="${t}">
              <strong>${TIER_CONFIG[t].label}</strong>
              <span>${TIER_CONFIG[t].description}</span>
            </button>
          `).join('')}
        </div>

        ${tier !== 'base' ? `
          <div class="tier-guidelines-box">
            <div style="font-weight:800; color:var(--ward-orange); margin-bottom:0.4rem; font-size:0.75rem;">
              <i class="fas fa-clipboard-list"></i> ITENS LIBERADOS PARA ${TIER_CONFIG[tier].label}:
            </div>
            <p class="tier-guidelines-text">${TIER_GUIDELINE_TEXTS[tier]}</p>
          </div>
        ` : ''}
      </div>
    `;
  }

  /* ==========================================================================
     4. WARD BUYING PRICES (REQUISITIONS & MUTANT PARTS)
     ========================================================================== */
  renderWardPrices() {
    const container = document.getElementById('ward-prices-matrix');
    if (!container) return;

    const q = this.normalize(this.searchQuery);
    let html = '';
    let totalItems = 0;

    this.wardPricesData.forEach(cat => {
      const filtered = (cat.items || []).filter(it => {
        if (!q) return true;
        return this.normalize(it.name).includes(q) || this.normalize(cat.category).includes(q);
      });

      if (filtered.length > 0) {
        totalItems += filtered.length;
        html += `
          <div>
            <div class="ward-group-title-strip">
              <i class="fas fa-crosshairs"></i> ${cat.category}
            </div>
            <p style="font-size:0.8rem; color:var(--text-dim); margin-bottom:0.75rem;">${cat.description}</p>
            <div class="technical-table-wrapper">
              <table class="ward-military-table">
                <thead>
                  <tr>
                    <th>Item / Espécime / Documento Requisitado</th>
                    <th>Prioridade WARD</th>
                    <th style="text-align:right;">A WARD Paga (₽)</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered.map(it => `
                    <tr>
                      <td style="font-weight:700; color:#fff;">${it.name}</td>
                      <td><span class="priority-stamp priority-${it.priority}">${it.priority}</span></td>
                      <td class="rouble-price-tag" style="font-size:1.05rem; text-align:right;">${this.formatRoubles(it.wardPays)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;
      }
    });

    if (totalItems === 0) {
      html = '<div style="text-align:center; padding:3rem; color:var(--text-dim);">[ NENHUM ITEM DA TABELA DE REQUISIÇÃO LOCALIZADO ]</div>';
    }

    container.innerHTML = html;
  }

  /* ==========================================================================
     5. TACTICAL SECTOR MAP
     ========================================================================== */
  renderTacticalMap() {
    // Rendered via static HTML grid in index.html
  }

  /* ==========================================================================
     6. PERSONNEL DOSSIERS & TRUST INDEX
     ========================================================================== */
  renderPersonnel() {
    const container = document.getElementById('personnel-dossiers-grid');
    if (!container) return;

    container.innerHTML = this.personnelData.map(p => `
      <div class="operator-dossier-card">
        <div class="operator-card-header">
          <div class="operator-id-frame">
            <i class="fas fa-user-shield"></i>
          </div>
          <div>
            <div style="font-size:0.7rem; color:var(--ward-orange); font-weight:800;">IDENTIFICAÇÃO: ${p.id}</div>
            <div class="operator-callsign">${p.callsign}</div>
            <div class="operator-rank">${p.rank}</div>
          </div>
        </div>

        <div class="trust-index-box">
          <div style="display:flex; justify-content:space-between; font-size:0.75rem;">
            <span style="color:var(--text-dim);">ÍNDICE DE CONFIANÇA WARD</span>
            <strong style="color:var(--ward-orange-bright);">${p.trustIndex} / 100</strong>
          </div>
          <div class="trust-bar-fill">
            <div class="trust-bar-fill-inner" style="width: ${p.trustIndex}%;"></div>
          </div>
        </div>

        <div style="font-size:0.75rem; color:var(--text-dim); margin-bottom:0.5rem; text-transform:uppercase;">
          CREDENCIAIS & OPERAÇÕES:
        </div>
        <div style="font-size:0.8rem; color:#ffffff; margin-bottom:0.75rem;">
          <div><strong>Autorização:</strong> ${p.clearance}</div>
          <div><strong>Setor Atual:</strong> ${p.sector}</div>
          <div><strong>Missões Concluídas:</strong> ${p.operationsCount}</div>
        </div>

        <div style="font-size:0.75rem; color:var(--text-dim); margin-bottom:0.4rem; text-transform:uppercase;">
          Registro Operacional:
        </div>
        <ul class="operator-records-list">
          ${(p.record || []).map(r => `<li>${r}</li>`).join('')}
        </ul>
      </div>
    `).join('');
  }

  /* ==========================================================================
     7. DIGITIZED CLASSIFIED ARCHIVES
     ========================================================================== */
  renderDocuments() {
    const container = document.getElementById('classified-docs-stack');
    if (!container) return;

    container.innerHTML = this.documentsData.map(doc => `
      <div class="classified-doc-sheet">
        <div class="doc-stamp-top">${doc.classification}</div>
        <div class="doc-header-meta">
          <div>PROTOCOLO: <strong>${doc.id}</strong> &bull; DATA: <strong>${doc.date}</strong></div>
          <div>EMISSOR: <strong>${doc.issuer}</strong> &bull; STATUS: <strong>${doc.status}</strong></div>
        </div>
        <h3 class="doc-title-main">${doc.title}</h3>
        <p class="doc-body-text">${doc.content}</p>
      </div>
    `).join('');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const terminal = new WardCommandTerminal();
  terminal.init();
});
