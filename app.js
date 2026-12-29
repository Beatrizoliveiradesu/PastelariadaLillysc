(function () {
  'use strict';

  const Logic = window.PastelariaLogic;
  if (!Logic) return;

  const STORAGE_KEY = 'pastelaria_da_lili_draft_v1';
  const LOGO_CANDIDATES = [
    './logo.png',
    './logo.jpg',
    './logo.webp',
    './assets/logo.png',
    './assets/logo.jpg'
  ];

  const state = {
    cart: {},
    searchQuery: '',
    order: {
      nome: '',
      modo: 'entrega',
      endereco: '',
      bairro: '',
      pagamento: '',
      troco: '',
      observacao: ''
    },
    validationAttempted: false
  };

  const els = {
    appShell: document.querySelector('.app-shell'),
    brandLogo: document.getElementById('brand-logo'),
    logoFallback: document.getElementById('logo-fallback'),
    statusPill: document.getElementById('status-pill'),
    statusBadgeText: document.getElementById('status-badge-text'),
    statusNoteText: document.getElementById('status-note-text'),
    closedAlert: document.getElementById('closed-alert'),
    closedAlertText: document.getElementById('closed-alert-text'),
    catLinks: Array.from(document.querySelectorAll('[data-cat-link]')),
    flavorSearch: document.getElementById('flavor-search'),
    clearSearchBtn: document.getElementById('clear-search-btn'),
    salgadosList: document.getElementById('salgados-list'),
    emptySearch: document.getElementById('empty-search'),
    floatingCartWrap: document.getElementById('floating-cart-wrap'),
    openCartBtn: document.getElementById('open-cart-btn'),
    floatingCartCount: document.getElementById('floating-cart-count'),
    floatingCartLabel: document.getElementById('floating-cart-label'),
    floatingCartTotal: document.getElementById('floating-cart-total'),
    cartBackdrop: document.getElementById('cart-backdrop'),
    cartSheet: document.getElementById('cart-sheet'),
    closeCartBtn: document.getElementById('close-cart-btn'),
    cartHeaderCount: document.getElementById('cart-header-count'),
    cartClosedBanner: document.getElementById('cart-closed-banner'),
    cartClosedBannerText: document.getElementById('cart-closed-banner-text'),
    cartEmptyState: document.getElementById('cart-empty-state'),
    emptyContinueBtn: document.getElementById('empty-continue-btn'),
    cartPopulatedContent: document.getElementById('cart-populated-content'),
    cartItemsList: document.getElementById('cart-items-list'),
    continueShoppingBtn: document.getElementById('continue-shopping-btn'),
    requestClearCartBtn: document.getElementById('request-clear-cart-btn'),
    clearConfirmBox: document.getElementById('clear-confirm-box'),
    confirmClearYesBtn: document.getElementById('confirm-clear-yes-btn'),
    confirmClearNoBtn: document.getElementById('confirm-clear-no-btn'),
    summarySubtotal: document.getElementById('summary-subtotal'),
    summaryDeliveryRow: document.getElementById('summary-delivery-row'),
    summaryTotal: document.getElementById('summary-total'),
    summaryTotalNote: document.getElementById('summary-total-note'),
    checkoutForm: document.getElementById('checkout-form'),
    customerName: document.getElementById('customer-name'),
    modoButtons: Array.from(document.querySelectorAll('[data-modo]')),
    deliveryFields: document.getElementById('delivery-fields'),
    pickupInfoPill: document.getElementById('pickup-info-pill'),
    customerAddress: document.getElementById('customer-address'),
    customerNeighborhood: document.getElementById('customer-neighborhood'),
    pagamentoButtons: Array.from(document.querySelectorAll('[data-pagamento]')),
    trocoField: document.getElementById('troco-field'),
    customerChange: document.getElementById('customer-change'),
    customerNotes: document.getElementById('customer-notes'),
    formErrorSummary: document.getElementById('form-error-summary'),
    whatsappReadyBox: document.getElementById('whatsapp-ready-box'),
    whatsappFallbackLink: document.getElementById('whatsapp-fallback-link')
  };

  function normalizeText(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function loadDraft() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.cart === 'object' && parsed.cart !== null) {
        state.cart = parsed.cart;
      }
      if (parsed && typeof parsed.order === 'object' && parsed.order !== null) {
        state.order = {
          ...state.order,
          ...parsed.order
        };
      }
    } catch (_) {
      // Ignora indisponibilidade de storage
    }
  }

  function saveDraft() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          cart: state.cart,
          order: state.order
        })
      );
    } catch (_) {
      // Ignora indisponibilidade de storage
    }
  }

  function setupLogoLoader() {
    const img = els.brandLogo;
    if (!img) return;

    let idx = 0;

    function tryNextLogo() {
      if (idx >= LOGO_CANDIDATES.length) {
        img.hidden = true;
        els.logoFallback.hidden = false;
        return;
      }
      const candidate = LOGO_CANDIDATES[idx];
      idx += 1;
      img.src = candidate;
    }

    img.addEventListener('load', () => {
      if (img.naturalWidth > 0) {
        img.hidden = false;
        els.logoFallback.hidden = true;
      }
    });

    img.addEventListener('error', tryNextLogo);
    tryNextLogo();
  }

  function renderStoreStatus() {
    const params = new URLSearchParams(window.location.search);
    const simulatedIso = params.get('horario');
    const referenceDate = simulatedIso && !Number.isNaN(Date.parse(simulatedIso))
      ? new Date(simulatedIso)
      : new Date();

    const status = Logic.getStoreStatus(referenceDate);

    els.statusPill.classList.toggle('is-open', status.isOpen);
    els.statusPill.classList.toggle('is-closed', !status.isOpen);
    els.statusBadgeText.textContent = status.badgeLabel;
    els.statusNoteText.textContent = status.scheduleNote;

    if (status.isOpen) {
      els.closedAlert.hidden = true;
      els.cartClosedBanner.hidden = true;
    } else {
      els.closedAlertText.textContent = status.bannerMessage;
      els.closedAlert.hidden = false;
      els.cartClosedBannerText.textContent = status.bannerMessage;
      els.cartClosedBanner.hidden = false;
    }
  }

  function setItemQty(itemId, nextQty) {
    const qty = Math.max(0, Math.floor(Number(nextQty) || 0));
    if (qty === 0) {
      delete state.cart[itemId];
    } else {
      const existingObs = state.cart[itemId] ? state.cart[itemId].obs : '';
      state.cart[itemId] = { qty, obs: existingObs || '' };
    }
    saveDraft();
    renderAll();
  }

  function updateItemObs(itemId, obsValue) {
    if (!state.cart[itemId]) return;
    state.cart[itemId].obs = obsValue;
    saveDraft();
  }

  function renderMenuCards() {
    const query = normalizeText(state.searchQuery);
    const items = Logic.MENU_ITEMS.filter((item) => {
      if (!query) return true;
      return normalizeText(item.name).includes(query);
    });

    els.salgadosList.innerHTML = '';
    els.emptySearch.hidden = items.length > 0;

    const fragment = document.createDocumentFragment();

    for (const item of items) {
      const entry = state.cart[item.id];
      const qty = entry ? Number(entry.qty) || 0 : 0;

      const card = document.createElement('article');
      card.className = `menu-card${qty > 0 ? ' in-cart' : ''}`;
      card.dataset.itemId = item.id;

      const info = document.createElement('div');
      info.className = 'menu-card-info';

      const title = document.createElement('h3');
      title.className = 'menu-card-title';
      title.textContent = item.name;

      const sub = document.createElement('p');
      sub.className = 'menu-card-sub';
      sub.textContent = item.prepNote;

      const price = document.createElement('span');
      price.className = 'menu-card-price';
      price.textContent = Logic.formatBRL(item.price);

      info.append(title, sub, price);

      const actionWrap = document.createElement('div');
      actionWrap.className = 'menu-card-action';

      if (qty === 0) {
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'btn btn-add-item';
        addBtn.textContent = 'Adicionar';
        addBtn.setAttribute('aria-label', `Adicionar ${item.name} ao carrinho`);
        addBtn.addEventListener('click', () => setItemQty(item.id, 1));
        actionWrap.appendChild(addBtn);
      } else {
        const stepper = document.createElement('div');
        stepper.className = 'qty-stepper';

        const decBtn = document.createElement('button');
        decBtn.type = 'button';
        decBtn.className = 'qty-btn';
        decBtn.textContent = '−';
        decBtn.setAttribute('aria-label', `Diminuir quantidade de ${item.name}`);
        decBtn.addEventListener('click', () => setItemQty(item.id, qty - 1));

        const val = document.createElement('span');
        val.className = 'qty-value';
        val.textContent = String(qty);
        val.setAttribute('aria-live', 'polite');

        const incBtn = document.createElement('button');
        incBtn.type = 'button';
        incBtn.className = 'qty-btn';
        incBtn.textContent = '+';
        incBtn.setAttribute('aria-label', `Aumentar quantidade de ${item.name}`);
        incBtn.addEventListener('click', () => setItemQty(item.id, qty + 1));

        stepper.append(decBtn, val, incBtn);
        actionWrap.appendChild(stepper);
      }

      card.append(info, actionWrap);
      fragment.appendChild(card);
    }

    els.salgadosList.appendChild(fragment);
  }

  function renderFloatingBar(summary) {
    const hasItems = summary.totalQty > 0;
    els.floatingCartWrap.hidden = !hasItems;
    els.appShell.classList.toggle('has-cart-bar', hasItems);

    if (!hasItems) return;

    els.floatingCartCount.textContent = String(summary.totalQty);
    els.floatingCartLabel.textContent = summary.totalQty === 1 ? 'item • Ver carrinho' : 'itens • Ver carrinho';
    els.floatingCartTotal.textContent = Logic.formatBRL(summary.subtotal);
  }

  function renderCartSheet(summary) {
    const hasItems = summary.totalQty > 0;
    els.cartHeaderCount.textContent = summary.totalQty === 1 ? '1 item' : `${summary.totalQty} itens`;
    els.cartEmptyState.hidden = hasItems;
    els.cartPopulatedContent.hidden = !hasItems;

    if (!hasItems) {
      els.clearConfirmBox.hidden = true;
      return;
    }

    els.cartItemsList.innerHTML = '';
    const fragment = document.createDocumentFragment();

    for (const item of summary.items) {
      const card = document.createElement('div');
      card.className = 'cart-item-card';
      card.dataset.cartItemId = item.id;

      const top = document.createElement('div');
      top.className = 'cart-item-top';

      const titleCol = document.createElement('div');
      const title = document.createElement('h4');
      title.className = 'cart-item-title';
      title.textContent = item.name;

      const unit = document.createElement('p');
      unit.className = 'cart-item-unit';
      unit.textContent = `${Logic.formatBRL(item.price)} cada`;

      titleCol.append(title, unit);

      const lineTotal = document.createElement('span');
      lineTotal.className = 'cart-item-subtotal';
      lineTotal.textContent = Logic.formatBRL(item.lineSubtotal);

      top.append(titleCol, lineTotal);

      const controls = document.createElement('div');
      controls.className = 'cart-item-controls';

      const stepper = document.createElement('div');
      stepper.className = 'qty-stepper';

      const decBtn = document.createElement('button');
      decBtn.type = 'button';
      decBtn.className = 'qty-btn';
      decBtn.textContent = '−';
      decBtn.setAttribute('aria-label', `Diminuir ${item.name}`);
      decBtn.addEventListener('click', () => setItemQty(item.id, item.qty - 1));

      const qtyVal = document.createElement('span');
      qtyVal.className = 'qty-value';
      qtyVal.textContent = String(item.qty);

      const incBtn = document.createElement('button');
      incBtn.type = 'button';
      incBtn.className = 'qty-btn';
      incBtn.textContent = '+';
      incBtn.setAttribute('aria-label', `Aumentar ${item.name}`);
      incBtn.addEventListener('click', () => setItemQty(item.id, item.qty + 1));

      stepper.append(decBtn, qtyVal, incBtn);

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'btn btn-remove-item';
      removeBtn.textContent = 'Remover';
      removeBtn.setAttribute('aria-label', `Remover ${item.name} do carrinho`);
      removeBtn.addEventListener('click', () => setItemQty(item.id, 0));

      controls.append(stepper, removeBtn);

      const obsLabel = document.createElement('label');
      obsLabel.className = 'sr-only';
      obsLabel.setAttribute('for', `obs-${item.id}`);
      obsLabel.textContent = `Observação para ${item.name}`;

      const obsInput = document.createElement('input');
      obsInput.type = 'text';
      obsInput.id = `obs-${item.id}`;
      obsInput.className = 'cart-item-obs-input';
      obsInput.placeholder = 'Observação (ex.: sem cebola)';
      obsInput.value = item.obs;
      obsInput.addEventListener('input', (e) => updateItemObs(item.id, e.target.value));

      card.append(top, controls, obsLabel, obsInput);
      fragment.appendChild(card);
    }

    els.cartItemsList.appendChild(fragment);

    els.summarySubtotal.textContent = Logic.formatBRL(summary.subtotal);
    const isEntrega = state.order.modo === 'entrega';
    els.summaryDeliveryRow.hidden = !isEntrega;
    els.summaryTotal.textContent = Logic.formatBRL(summary.subtotal);
    els.summaryTotalNote.hidden = !isEntrega;
  }

  function renderFormState() {
    els.customerName.value = state.order.nome;
    els.customerAddress.value = state.order.endereco;
    els.customerNeighborhood.value = state.order.bairro;
    els.customerChange.value = state.order.troco;
    els.customerNotes.value = state.order.observacao;

    const isEntrega = state.order.modo === 'entrega';
    els.deliveryFields.hidden = !isEntrega;
    els.pickupInfoPill.hidden = isEntrega;

    for (const btn of els.modoButtons) {
      const selected = btn.dataset.modo === state.order.modo;
      btn.classList.toggle('is-selected', selected);
      btn.setAttribute('aria-pressed', String(selected));
    }

    for (const btn of els.pagamentoButtons) {
      const selected = btn.dataset.pagamento === state.order.pagamento;
      btn.classList.toggle('is-selected', selected);
      btn.setAttribute('aria-pressed', String(selected));
    }

    els.trocoField.hidden = state.order.pagamento !== 'Dinheiro';

    if (state.validationAttempted) {
      applyValidationUI(false);
    }
  }

  function applyValidationUI(focusFirst) {
    const summary = Logic.calculateCartSummary(state.cart);
    const validation = Logic.validateOrder(state.order, summary.items);

    const fieldKeys = ['nome', 'modo', 'endereco', 'bairro', 'pagamento'];
    for (const key of fieldKeys) {
      const wrapper = els.checkoutForm.querySelector(`[data-field="${key}"]`);
      const errorEl = document.getElementById(`error-${key}`);
      const msg = validation.errors[key] || '';

      if (wrapper) {
        wrapper.classList.toggle('has-error', Boolean(msg));
      }
      if (errorEl) {
        errorEl.textContent = msg;
        errorEl.hidden = !msg;
      }
    }

    if (!validation.valid) {
      const messages = Object.values(validation.errors);
      els.formErrorSummary.textContent = `Revise antes de enviar: ${messages.join(' ')}`;
      els.formErrorSummary.hidden = false;

      if (focusFirst && validation.firstErrorField) {
        const targetMap = {
          nome: els.customerName,
          endereco: els.customerAddress,
          bairro: els.customerNeighborhood,
          modo: els.modoButtons[0],
          pagamento: els.pagamentoButtons[0]
        };
        const focusEl = targetMap[validation.firstErrorField];
        if (focusEl) {
          focusEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          focusEl.focus({ preventScroll: true });
        }
      }
    } else {
      els.formErrorSummary.hidden = true;
      els.formErrorSummary.textContent = '';
    }

    return validation;
  }

  function openCart() {
    els.cartBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    els.whatsappReadyBox.hidden = true;
    els.closeCartBtn.focus();
  }

  function closeCart() {
    els.cartBackdrop.hidden = true;
    document.body.style.overflow = '';
    els.clearConfirmBox.hidden = true;
  }

  function renderAll() {
    const summary = Logic.calculateCartSummary(state.cart);
    renderMenuCards();
    renderFloatingBar(summary);
    renderCartSheet(summary);
    renderFormState();
  }

  function bindEvents() {
    // Busca de sabores
    els.flavorSearch.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      els.clearSearchBtn.hidden = !state.searchQuery.trim();
      renderMenuCards();
    });

    els.clearSearchBtn.addEventListener('click', () => {
      state.searchQuery = '';
      els.flavorSearch.value = '';
      els.clearSearchBtn.hidden = true;
      renderMenuCards();
      els.flavorSearch.focus();
    });

    // Navegação de categorias ativa ao clicar
    for (const link of els.catLinks) {
      link.addEventListener('click', () => {
        for (const item of els.catLinks) {
          item.classList.toggle('is-active', item === link);
        }
      });
    }

    // Abrir e fechar carrinho
    els.openCartBtn.addEventListener('click', openCart);
    els.closeCartBtn.addEventListener('click', closeCart);
    els.continueShoppingBtn.addEventListener('click', closeCart);
    els.emptyContinueBtn.addEventListener('click', closeCart);

    els.cartBackdrop.addEventListener('click', (e) => {
      if (e.target === els.cartBackdrop) {
        closeCart();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !els.cartBackdrop.hidden) {
        closeCart();
      }
    });

    // Limpar carrinho com confirmação
    els.requestClearCartBtn.addEventListener('click', () => {
      els.clearConfirmBox.hidden = false;
    });

    els.confirmClearNoBtn.addEventListener('click', () => {
      els.clearConfirmBox.hidden = true;
    });

    els.confirmClearYesBtn.addEventListener('click', () => {
      state.cart = {};
      state.validationAttempted = false;
      els.clearConfirmBox.hidden = true;
      els.whatsappReadyBox.hidden = true;
      saveDraft();
      renderAll();
    });

    // Campos do formulário
    els.customerName.addEventListener('input', (e) => {
      state.order.nome = e.target.value;
      saveDraft();
      if (state.validationAttempted) applyValidationUI(false);
    });

    els.customerAddress.addEventListener('input', (e) => {
      state.order.endereco = e.target.value;
      saveDraft();
      if (state.validationAttempted) applyValidationUI(false);
    });

    els.customerNeighborhood.addEventListener('input', (e) => {
      state.order.bairro = e.target.value;
      saveDraft();
      if (state.validationAttempted) applyValidationUI(false);
    });

    els.customerChange.addEventListener('input', (e) => {
      state.order.troco = e.target.value;
      saveDraft();
    });

    els.customerNotes.addEventListener('input', (e) => {
      state.order.observacao = e.target.value;
      saveDraft();
    });

    for (const btn of els.modoButtons) {
      btn.addEventListener('click', () => {
        state.order.modo = btn.dataset.modo;
        saveDraft();
        renderCartSheet(Logic.calculateCartSummary(state.cart));
        renderFormState();
      });
    }

    for (const btn of els.pagamentoButtons) {
      btn.addEventListener('click', () => {
        state.order.pagamento = btn.dataset.pagamento;
        saveDraft();
        renderFormState();
      });
    }

    // Envio para WhatsApp
    els.checkoutForm.addEventListener('submit', (e) => {
      e.preventDefault();
      state.validationAttempted = true;

      const validation = applyValidationUI(true);
      if (!validation.valid) {
        els.whatsappReadyBox.hidden = true;
        return;
      }

      const summary = Logic.calculateCartSummary(state.cart);
      const message = Logic.buildWhatsAppMessage(state.order, summary.items);
      const url = Logic.buildWhatsAppUrl(message);

      els.whatsappFallbackLink.href = url;
      els.whatsappReadyBox.hidden = false;

      window.open(url, '_blank', 'noopener,noreferrer');
    });
  }

  function init() {
    loadDraft();
    setupLogoLoader();
    renderStoreStatus();
    renderAll();
    bindEvents();
    window.setInterval(renderStoreStatus, 30000);
  }

  init();
})();
