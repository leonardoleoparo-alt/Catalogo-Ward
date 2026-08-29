/**
 * WARD // INTERNAL OPERATIONS NETWORK (ВАРТА // SIRCAA)
 * Operational Terminal Controller — S.T.A.L.K.E.R. 2 Heart of Chornobyl
 */

class WardCommandTerminal {
  constructor() {
    this.craftingData = [];
    this.vendorsData = [];
    this.wardPricesData = [];
    this.personnelData = [];
    this.documentsData = [];

    this.activeSection = 'dashboard'; // dashboard | crafting | vendors | ward-prices | map | personnel | documents
    this.selectedStationId = null;
    this.selectedVendorId = null;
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
    const updateTime = () => {
      const now = new Date();
      if (clockEl) {
        clockEl.textContent = now.toLocaleTimeString('pt-BR', { hour12: false });
      }
    };
    updateTime();
    setInterval(updateTime, 1000);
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
      case 'dashboard':
        this.renderDashboard();
        break;
      case 'crafting':
        this.renderCrafting();
        break;
      case 'vendors':
        this.renderVendors();
        break;
      case 'ward-prices':
        this.renderWardPrices();
        break;
      case 'map':
        this.renderTacticalMap();
        break;
      case 'personnel':
        this.renderPersonnel();
        break;
      case 'documents':
        this.renderDocuments();
        break;
    }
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
     2. CRAFTING (LOGISTICS & WORKBENCHES)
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
      const nameM = this.normalize(recipe.name).includes(q);
      const catM = this.normalize(recipe.category).includes(q);
      const matM = (recipe.materials || []).some(m => this.normalize(m.name).includes(q));
      return nameM || catM || matM;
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
     3. VENDORS & WARD ARSENAL
     ========================================================================== */
  renderVendors() {
    const cardsContainer = document.getElementById('vendors-selector-cards');
    const tableContainer = document.getElementById('vendors-inventory-table');
    if (!cardsContainer || !tableContainer) return;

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
        this.renderVendors();
      });
    });

    const currentVendor = this.vendorsData.find(v => v.id === this.selectedVendorId) || this.vendorsData[0];
    if (!currentVendor) return;

    const q = this.normalize(this.searchQuery);
    const filtered = (currentVendor.items || []).filter(it => {
      if (!q) return true;
      return this.normalize(it.name).includes(q) || this.normalize(it.category).includes(q);
    });

    tableContainer.innerHTML = `
      <div style="padding:1.25rem; background:var(--ward-inset); border-bottom:1px solid var(--ward-border);">
        <h3 style="font-size:1.2rem; font-weight:800; color:#fff;"><i class="fas fa-warehouse" style="color:var(--ward-orange);"></i> ${currentVendor.name}</h3>
        <div style="font-size:0.8rem; color:var(--ward-orange-bright);"><i class="fas fa-location-dot"></i> ${currentVendor.location}</div>
      </div>

      <table class="ward-military-table">
        <thead>
          <tr>
            <th>Item / Equipamento</th>
            <th>Designação</th>
            <th style="text-align:right;">Preço em Rublos</th>
          </tr>
        </thead>
        <tbody>
          ${filtered.length === 0 ? `
            <tr>
              <td colspan="3" style="text-align:center; padding:2.5rem; color:var(--text-dim);">
                [ NENHUM ITEM DISPONÍVEL NO ESTOQUE ]
              </td>
            </tr>
          ` : filtered.map(it => `
            <tr>
              <td style="font-weight:700; color:#ffffff;">${it.name}</td>
              <td><span class="recipe-category-pill">${it.category}</span></td>
              <td class="rouble-price-tag" style="text-align:right;">${this.formatRoubles(it.price)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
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
    // Map is rendered statically in HTML with dynamic status updates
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
