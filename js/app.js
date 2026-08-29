/**
 * WARD // FIELD DATABASE - TERMINAL CONTROLLER
 * Lightweight, zero-dependency controller for Crafting, Vendors, and WARD Buying Prices.
 */

class WardTerminalApp {
  constructor() {
    this.craftingData = [];
    this.vendorsData = [];
    this.wardPricesData = [];

    this.activeSection = 'crafting'; // 'crafting' | 'vendors' | 'ward-prices'
    this.selectedStationId = null;
    this.selectedVendorId = null;
    this.searchQuery = '';
  }

  async init() {
    await this.loadAllData();
    this.setupNavigation();
    this.setupSearch();
    this.handleRouting();

    window.addEventListener('hashchange', () => this.handleRouting());
  }

  async loadAllData() {
    try {
      const [craftRes, vendRes, wardRes] = await Promise.all([
        fetch('data/crafting.json'),
        fetch('data/vendors.json'),
        fetch('data/ward_prices.json')
      ]);

      this.craftingData = await craftRes.json();
      this.vendorsData = await vendRes.json();
      this.wardPricesData = await wardRes.json();

      if (this.craftingData.length > 0) {
        this.selectedStationId = this.craftingData[0].id;
      }
      if (this.vendorsData.length > 0) {
        this.selectedVendorId = this.vendorsData[0].id;
      }
    } catch (err) {
      console.error('Falha ao carregar dados do terminal WARD:', err);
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

  setupNavigation() {
    const navButtons = document.querySelectorAll('.nav-btn');
    navButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const section = e.currentTarget.getAttribute('data-section');
        if (section) {
          window.location.hash = section;
        }
      });
    });
  }

  setupSearch() {
    const input = document.getElementById('terminal-search');
    const clearBtn = document.getElementById('clear-search-btn');

    input?.addEventListener('input', (e) => {
      this.searchQuery = e.target.value;
      if (clearBtn) {
        clearBtn.style.display = this.searchQuery ? 'block' : 'none';
      }
      this.renderCurrentSection();
    });

    clearBtn?.addEventListener('click', () => {
      if (input) input.value = '';
      this.searchQuery = '';
      clearBtn.style.display = 'none';
      this.renderCurrentSection();
    });
  }

  handleRouting() {
    const hash = window.location.hash.replace('#', '').trim();
    if (['crafting', 'vendors', 'ward-prices'].includes(hash)) {
      this.activeSection = hash;
    } else {
      this.activeSection = 'crafting';
    }

    // Update active class on nav
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-section') === this.activeSection);
    });

    // Update active view
    document.querySelectorAll('.terminal-view').forEach(view => {
      view.classList.toggle('active', view.id === `view-${this.activeSection}`);
    });

    this.renderCurrentSection();
  }

  renderCurrentSection() {
    switch (this.activeSection) {
      case 'crafting':
        this.renderCrafting();
        break;
      case 'vendors':
        this.renderVendors();
        break;
      case 'ward-prices':
        this.renderWardPrices();
        break;
    }
  }

  /* ==========================================================================
     1. CRAFTING VIEW
     ========================================================================== */
  renderCrafting() {
    const stationPillsContainer = document.getElementById('crafting-station-pills');
    const stationHeaderContainer = document.getElementById('crafting-station-header');
    const recipesContainer = document.getElementById('crafting-recipes-container');
    if (!stationPillsContainer || !recipesContainer) return;

    // Render Station Selection Pills
    stationPillsContainer.innerHTML = this.craftingData.map(station => {
      const active = station.id === this.selectedStationId ? 'active' : '';
      return `
        <button class="station-pill-btn ${active}" data-station="${station.id}">
          <i class="fas fa-hammer"></i> ${station.name} (${station.recipes?.length || 0})
        </button>
      `;
    }).join('');

    stationPillsContainer.querySelectorAll('.station-pill-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.selectedStationId = e.currentTarget.getAttribute('data-station');
        this.renderCrafting();
      });
    });

    const currentStation = this.craftingData.find(s => s.id === this.selectedStationId) || this.craftingData[0];
    if (!currentStation) return;

    if (stationHeaderContainer) {
      stationHeaderContainer.innerHTML = `
        <h3 class="station-title"><i class="fas fa-industry"></i> ${currentStation.name}</h3>
        <p class="station-meta"><i class="fas fa-location-dot" style="color:var(--ward-amber-bright);"></i> <strong>Localização:</strong> ${currentStation.location} &bull; ${currentStation.description}</p>
      `;
    }

    // Filter recipes by search query
    const q = this.normalize(this.searchQuery);
    const filteredRecipes = (currentStation.recipes || []).filter(recipe => {
      if (!q) return true;
      const nameMatch = this.normalize(recipe.name).includes(q);
      const catMatch = this.normalize(recipe.category).includes(q);
      const matMatch = (recipe.materials || []).some(m => this.normalize(m.name).includes(q));
      return nameMatch || catMatch || matMatch;
    });

    if (filteredRecipes.length === 0) {
      recipesContainer.innerHTML = `
        <div style="grid-column:1/-1; text-align:center; padding:3rem; color:var(--text-dim); font-family:var(--font-mono);">
          [ NENHUMA RECEITA ENCONTRADA PARA ESTA BUSCA ]
        </div>
      `;
      return;
    }

    recipesContainer.innerHTML = filteredRecipes.map(recipe => `
      <div class="recipe-card">
        <div>
          <div class="recipe-card-header">
            <div>
              <div class="recipe-item-name">${recipe.outputQuantity > 1 ? `${recipe.outputQuantity}x ` : ''}${recipe.name}</div>
              <span class="recipe-category-tag">${recipe.category || 'Item'}</span>
            </div>
            <span style="font-family:var(--font-mono); font-size:0.75rem; color:var(--text-dim);"><i class="fas fa-cube"></i></span>
          </div>

          <div class="materials-block-title">Materiais Necessários:</div>
          <ul class="materials-checklist">
            ${(recipe.materials || []).map(mat => `
              <li class="mat-item">
                <span>${mat.name}</span>
                <span class="mat-qty-badge">${mat.quantity}x</span>
              </li>
            `).join('')}
          </ul>
        </div>

        ${recipe.notes ? `
          <div class="recipe-notes">
            <strong style="color:var(--ward-green-light);">Nota:</strong> ${recipe.notes}
          </div>
        ` : ''}
      </div>
    `).join('');
  }

  /* ==========================================================================
     2. VENDORS VIEW
     ========================================================================== */
  renderVendors() {
    const selectorContainer = document.getElementById('vendor-selector-cards');
    const inventoryContainer = document.getElementById('vendor-inventory-details');
    if (!selectorContainer || !inventoryContainer) return;

    // Render Vendor Selection Cards
    selectorContainer.innerHTML = this.vendorsData.map(vendor => {
      const active = vendor.id === this.selectedVendorId ? 'active' : '';
      return `
        <div class="vendor-select-card ${active}" data-vendor="${vendor.id}">
          <div class="vendor-card-name"><i class="fas fa-user-shield"></i> ${vendor.name}</div>
          <div class="vendor-card-role">${vendor.role}</div>
        </div>
      `;
    }).join('');

    selectorContainer.querySelectorAll('.vendor-select-card').forEach(card => {
      card.addEventListener('click', (e) => {
        this.selectedVendorId = e.currentTarget.getAttribute('data-vendor');
        this.renderVendors();
      });
    });

    const currentVendor = this.vendorsData.find(v => v.id === this.selectedVendorId) || this.vendorsData[0];
    if (!currentVendor) return;

    const q = this.normalize(this.searchQuery);
    const filteredItems = (currentVendor.items || []).filter(it => {
      if (!q) return true;
      return this.normalize(it.name).includes(q) || this.normalize(it.category).includes(q);
    });

    inventoryContainer.innerHTML = `
      <div class="vendor-inventory-header">
        <h3 class="vendor-title"><i class="fas fa-store"></i> ${currentVendor.name} &bull; ${currentVendor.role}</h3>
        <div class="vendor-meta-location"><i class="fas fa-location-crosshairs"></i> ${currentVendor.location}</div>
        <p style="font-size:0.85rem; color:var(--text-muted); margin-top:0.4rem;">${currentVendor.notes}</p>
      </div>

      <table class="technical-table">
        <thead>
          <tr>
            <th>Item Disponível</th>
            <th>Categoria</th>
            <th>Preço de Compra (₽)</th>
          </tr>
        </thead>
        <tbody>
          ${filteredItems.length === 0 ? `
            <tr>
              <td colspan="3" style="text-align:center; padding:2rem; color:var(--text-dim); font-family:var(--font-mono);">
                [ NENHUM ITEM ENCONTRADO NESTE VENDEDOR ]
              </td>
            </tr>
          ` : filteredItems.map(it => `
            <tr>
              <td style="font-weight:600; color:#fff;">${it.name}</td>
              <td><span class="recipe-category-tag">${it.category}</span></td>
              <td class="price-roubles">${this.formatRoubles(it.price)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  /* ==========================================================================
     3. WARD BUYING PRICES VIEW
     ========================================================================== */
  renderWardPrices() {
    const container = document.getElementById('ward-prices-content');
    if (!container) return;

    const q = this.normalize(this.searchQuery);

    let html = '';
    let totalItemsMatched = 0;

    this.wardPricesData.forEach(catGroup => {
      const filtered = (catGroup.items || []).filter(item => {
        if (!q) return true;
        return this.normalize(item.name).includes(q) || this.normalize(catGroup.category).includes(q) || this.normalize(item.notes).includes(q);
      });

      if (filtered.length > 0) {
        totalItemsMatched += filtered.length;
        html += `
          <div class="ward-category-section">
            <h4 class="ward-category-title"><i class="fas fa-shield-halved"></i> ${catGroup.category}</h4>
            <p class="ward-category-desc">${catGroup.description}</p>

            <table class="technical-table" style="background:var(--zone-bg-panel); border:1px solid var(--border-technical);">
              <thead>
                <tr>
                  <th>Item / Artefato / Dado</th>
                  <th>Prioridade WARD</th>
                  <th>A WARD Paga (₽)</th>
                  <th>Notas Operacionais</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.map(item => `
                  <tr>
                    <td style="font-weight:700; color:#fff;">${item.name}</td>
                    <td><span class="priority-badge priority-${item.priority}">${item.priority}</span></td>
                    <td class="price-roubles" style="font-size:1.05rem;">${this.formatRoubles(item.wardPays)}</td>
                    <td style="font-size:0.8rem; color:var(--text-muted);">${item.notes || '—'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;
      }
    });

    if (totalItemsMatched === 0) {
      html = `
        <div style="text-align:center; padding:3rem; color:var(--text-dim); font-family:var(--font-mono);">
          [ NENHUM ITEM DA TABELA DE REQUISIÇÃO WARD CORRESPONDE À BUSCA ]
        </div>
      `;
    }

    container.innerHTML = html;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const terminal = new WardTerminalApp();
  terminal.init();
});
