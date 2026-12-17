const menuToggle = document.querySelector('.menu-toggle');
const siteNav = document.querySelector('.site-nav');
const toast = document.querySelector('[data-toast]');
let toastTimer;
const CART_STORAGE_KEY = 'mecatico-cart';

if (menuToggle && siteNav) {
  menuToggle.addEventListener('click', () => {
    const isOpen = siteNav.classList.toggle('open');
    menuToggle.setAttribute('aria-expanded', String(isOpen));
  });

  siteNav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      siteNav.classList.remove('open');
      menuToggle.setAttribute('aria-expanded', 'false');
    });
  });
}

const productGrid = document.querySelector('[data-product-grid]');
const searchInput = document.querySelector('#product-search');
const categoryFilters = document.querySelector('[data-category-filters]');
const catalogEmpty = document.querySelector('[data-catalog-empty]');
let allProducts = [];
let selectedCategory = 'Todos';
let pendingQuantities = {};
let cart = loadCart();

const formatPrice = (price) => `$${Number(price).toLocaleString('es-CO')}`;

const escapeHtml = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#039;');

const productVisual = (product) => {
  const imagePath = product.image || `img/products/${encodeURIComponent(product.code)}.png`;
  return `
    <img class="product-photo" src="${escapeHtml(imagePath)}" alt="${escapeHtml(product.name)}" loading="lazy" />
    <div class="product-placeholder" aria-label="Imagen próximamente disponible"><span aria-hidden="true">♥</span><strong>M</strong><small>Puro Antojo</small><em>Imagen próximamente</em></div>
  `;
};

const prepareProductImages = () => {
  productGrid?.querySelectorAll('.product-photo').forEach((image) => {
    const placeholder = image.nextElementSibling;
    image.addEventListener('load', () => {
      image.classList.add('is-loaded');
      if (placeholder) placeholder.hidden = true;
    }, { once: true });
    image.addEventListener('error', () => {
      image.hidden = true;
    }, { once: true });
  });
};

const renderProducts = () => {
  const searchTerm = searchInput?.value.trim().toLowerCase() || '';
  const visibleProducts = allProducts.filter((product) => {
    const matchesCategory = selectedCategory === 'Todos' || product.category === selectedCategory;
    const searchableText = `${product.name} ${product.code} ${product.category} ${product.presentation}`.toLowerCase();
    return matchesCategory && searchableText.includes(searchTerm);
  });

  if (productGrid) {
    productGrid.innerHTML = visibleProducts.map((product) => `
      <article class="product-card">
        <div class="product-image">${productVisual(product)}</div>
        <div class="product-card-body">
          <p class="product-category">${escapeHtml(product.category)}</p>
          <h3>${escapeHtml(product.name)}</h3>
          <p class="product-code">Código ${escapeHtml(product.code)}</p>
          <dl class="product-details">
            <div><dt>Presentación</dt><dd>${escapeHtml(product.presentation)}</dd></div>
            <div><dt>Peso</dt><dd>${escapeHtml(product.weight)}</dd></div>
          </dl>
          <div class="product-card-footer">
            <strong class="product-price">${formatPrice(product.price)}</strong>
            <div class="product-purchase-row">
              <div class="quantity-control" aria-label="Cantidad de ${escapeHtml(product.name)}">
                <button type="button" data-product-action="decrease" data-product-code="${escapeHtml(product.code)}" aria-label="Disminuir cantidad">−</button>
                <span data-product-quantity="${escapeHtml(product.code)}">${pendingQuantities[product.code] || 1}</span>
                <button type="button" data-product-action="increase" data-product-code="${escapeHtml(product.code)}" aria-label="Aumentar cantidad">+</button>
              </div>
              <button class="add-button" type="button" data-add-product="${escapeHtml(product.code)}">Agregar al carrito</button>
            </div>
            <p class="product-cart-status" data-product-cart-status="${escapeHtml(product.code)}" hidden></p>
          </div>
        </div>
      </article>
    `).join('');
    prepareProductImages();
    updateProductCartStatuses();
  }

  if (catalogEmpty) catalogEmpty.hidden = visibleProducts.length !== 0;
};

const buildCategoryFilters = () => {
  const categories = ['Todos', ...new Set(allProducts.map((product) => product.category))];
  if (!categoryFilters) return;

  categoryFilters.innerHTML = categories.map((category) => `
    <button class="filter-button${category === 'Todos' ? ' active' : ''}" type="button" data-category="${escapeHtml(category)}" aria-pressed="${category === 'Todos'}">${escapeHtml(category)}</button>
  `).join('');

  categoryFilters.querySelectorAll('[data-category]').forEach((button) => {
    button.addEventListener('click', () => {
      selectedCategory = button.dataset.category;
      categoryFilters.querySelectorAll('.filter-button').forEach((filter) => {
        const isActive = filter === button;
        filter.classList.toggle('active', isActive);
        filter.setAttribute('aria-pressed', String(isActive));
      });
      renderProducts();
    });
  });
};

if (productGrid) {
  fetch('data/products.json')
    .then((response) => {
      if (!response.ok) throw new Error('No se pudo cargar el catálogo');
      return response.json();
    })
    .then((products) => {
      allProducts = Array.isArray(products) ? products : [];
      buildCategoryFilters();
      renderProducts();
      renderCart();
    })
    .catch(() => {
      allProducts = [];
      renderProducts();
      renderCart();
      if (catalogEmpty) {
        catalogEmpty.hidden = false;
        catalogEmpty.textContent = 'El catálogo estará disponible muy pronto.';
      }
    });

  searchInput?.addEventListener('input', renderProducts);
}

function loadCart() {
  try {
    const storedCart = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || '[]');
    if (!Array.isArray(storedCart)) return [];
    return storedCart
      .filter((item) => item && item.code && Number(item.quantity) > 0)
      .map((item) => ({ code: String(item.code), quantity: Math.max(1, Math.floor(Number(item.quantity))) }));
  } catch {
    return [];
  }
}

function saveCart() {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
}

function showMessage(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('visible'), 3000);
}

const cartDrawer = document.querySelector('[data-cart-drawer]');
const cartBackdrop = document.querySelector('[data-cart-backdrop]');
const cartItems = document.querySelector('[data-cart-items]');
const cartEmpty = document.querySelector('[data-cart-empty]');
const cartSummary = document.querySelector('[data-cart-summary]');
const cartSubtotal = document.querySelector('[data-cart-subtotal]');
const cartTotal = document.querySelector('[data-cart-total]');
const mobileCart = document.querySelector('[data-mobile-cart]');
const orderLayer = document.querySelector('[data-order-layer]');
const customerPanel = document.querySelector('[data-customer-panel]');
const confirmationPanel = document.querySelector('[data-confirmation-panel]');
const customerForm = document.querySelector('[data-customer-form]');
const addressFields = document.querySelector('[data-address-fields]');
const deliveryNote = document.querySelector('[data-delivery-note]');
const formError = document.querySelector('[data-form-error]');
const confirmationContent = document.querySelector('[data-confirmation-content]');
const whatsappActions = document.querySelector('[data-whatsapp-actions]');
const confirmedNote = document.querySelector('[data-confirmed-note]');
const confirmOrderButton = document.querySelector('[data-confirm-order]');
const thankYouPanel = document.querySelector('[data-thank-you-panel]');
const phoneInput = document.querySelector('input[name="phone"]');
const whatsappInput = document.querySelector('input[name="whatsapp"]');
const sameWhatsappInput = document.querySelector('[data-sync-whatsapp]');
let customerData = null;
const WHATSAPP_MAIN = '573027552684';
const WHATSAPP_COPY = '573136209940';
const CALI_DELIVERY_FEE = 8000;
const CALI_MINIMUM_PRODUCTS = 20000;

const getCartProducts = () => cart.map((line) => {
  const product = allProducts.find((item) => String(item.code) === String(line.code));
  return product ? { ...product, quantity: line.quantity } : null;
}).filter(Boolean);

const getCartUnits = () => cart.reduce((total, line) => total + line.quantity, 0);

const getCartSubtotal = () => getCartProducts().reduce((total, product) => total + (Number(product.price) * product.quantity), 0);

const normalizeCity = (value) => String(value || '')
  .trim()
  .toLocaleLowerCase('es-CO')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '');

function getDeliveryData(data = customerData) {
  const deliveryType = data?.deliveryType || customerForm?.querySelector('input[name="deliveryType"]:checked')?.value || '';
  const city = data?.city || customerForm?.elements.city?.value || '';
  const neighborhood = data?.neighborhood || customerForm?.elements.neighborhood?.value || '';

  if (deliveryType === 'Recoger pedido') {
    return { type: deliveryType, label: '$0', fee: 0, total: getCartSubtotal(), isCali: false, isConfirmed: true };
  }

  const isTerranova = normalizeCity(neighborhood) === 'terranova';
  if (deliveryType === 'Domicilio' && isTerranova) {
    return { type: deliveryType, label: '$0', fee: 0, total: getCartSubtotal(), isCali: false, isTerranova: true, isConfirmed: true };
  }

  if (deliveryType === 'Domicilio' && normalizeCity(city) === 'cali') {
    return { type: deliveryType, label: formatPrice(CALI_DELIVERY_FEE), fee: CALI_DELIVERY_FEE, total: getCartSubtotal() + CALI_DELIVERY_FEE, isCali: true, isTerranova: false, isConfirmed: true };
  }

  if (deliveryType === 'Domicilio') {
    return { type: deliveryType, label: 'Por confirmar', fee: 0, total: getCartSubtotal(), isCali: false, isConfirmed: false };
  }

  return { type: '', label: 'Por calcular', fee: 0, total: getCartSubtotal(), isCali: false, isConfirmed: false };
}

function updateProductCartStatuses() {
  const quantities = new Map(cart.map((line) => [String(line.code), line.quantity]));
  productGrid?.querySelectorAll('[data-product-cart-status]').forEach((status) => {
    const quantity = quantities.get(String(status.dataset.productCartStatus)) || 0;
    status.hidden = quantity === 0;
    status.textContent = quantity ? `En tu carrito: ${quantity}` : '';
  });
}

function renderCart() {
  const productsInCart = getCartProducts();
  const units = getCartUnits();
  const subtotal = getCartSubtotal();
  const deliveryData = getDeliveryData();

  if (cartItems) {
    cartItems.innerHTML = productsInCart.map((product) => `
      <article class="cart-item">
        <div class="cart-item-info">
          <h3>${escapeHtml(product.name)}</h3>
          <p>${escapeHtml(product.presentation)} · ${formatPrice(product.price)} c/u</p>
        </div>
        <div class="cart-item-bottom">
          <div class="cart-quantity" aria-label="Cantidad de ${escapeHtml(product.name)}">
            <button type="button" data-cart-action="decrease" data-cart-code="${escapeHtml(product.code)}" aria-label="Disminuir cantidad">−</button>
            <span>${product.quantity}</span>
            <button type="button" data-cart-action="increase" data-cart-code="${escapeHtml(product.code)}" aria-label="Aumentar cantidad">+</button>
          </div>
          <strong>${formatPrice(Number(product.price) * product.quantity)}</strong>
          <button class="cart-remove" type="button" data-cart-action="remove" data-cart-code="${escapeHtml(product.code)}">Eliminar</button>
        </div>
      </article>
    `).join('');
  }

  if (cartEmpty) cartEmpty.hidden = productsInCart.length !== 0;
  if (cartSummary) cartSummary.hidden = false;
  if (cartSubtotal) cartSubtotal.textContent = formatPrice(subtotal);
  document.querySelectorAll('[data-cart-delivery]').forEach((delivery) => {
    delivery.textContent = deliveryData.label;
  });
  if (cartTotal) cartTotal.textContent = formatPrice(deliveryData.total);
  document.querySelectorAll('[data-cart-selected-count]').forEach((count) => {
    count.textContent = `${productsInCart.length} ${productsInCart.length === 1 ? 'producto seleccionado' : 'productos seleccionados'}`;
  });
  updateProductCartStatuses();

  document.querySelectorAll('[data-cart-count]').forEach((counter) => {
    counter.textContent = units;
  });

  if (mobileCart) {
    mobileCart.hidden = units === 0;
    mobileCart.querySelector('[data-mobile-cart-count]').textContent = units;
    mobileCart.querySelector('[data-mobile-cart-total]').textContent = formatPrice(deliveryData.total);
  }
}

function openCart() {
  if (!cartDrawer) return;
  cartDrawer.classList.add('open');
  cartDrawer.setAttribute('aria-hidden', 'false');
  if (cartBackdrop) cartBackdrop.hidden = false;
  document.body.classList.add('cart-open');
}

function closeCart() {
  if (!cartDrawer) return;
  cartDrawer.classList.remove('open');
  cartDrawer.setAttribute('aria-hidden', 'true');
  if (cartBackdrop) cartBackdrop.hidden = true;
  document.body.classList.remove('cart-open');
}

function addProductToCart(code, quantity) {
  const product = allProducts.find((item) => String(item.code) === String(code));
  if (!product) return;
  const existing = cart.find((line) => String(line.code) === String(code));
  if (existing) existing.quantity += quantity;
  else cart.push({ code: String(code), quantity });
  saveCart();
  renderCart();
  showMessage('✓ Producto agregado a tu pedido');
}

function updateCartQuantity(code, change) {
  const line = cart.find((item) => String(item.code) === String(code));
  if (!line) return;
  line.quantity = Math.max(1, line.quantity + change);
  saveCart();
  renderCart();
}

function removeProductFromCart(code) {
  cart = cart.filter((line) => String(line.code) !== String(code));
  saveCart();
  renderCart();
  showMessage('Producto eliminado');
}

document.querySelectorAll('[data-cart-button], [data-mobile-cart]').forEach((button) => {
  button.addEventListener('click', openCart);
});

document.querySelector('[data-cart-close]')?.addEventListener('click', closeCart);
cartBackdrop?.addEventListener('click', closeCart);
document.querySelector('[data-cart-continue]')?.addEventListener('click', closeCart);
document.querySelector('[data-cart-next]')?.addEventListener('click', () => {
  if (!getCartProducts().length) {
    showMessage('Tu carrito está vacío. Elige algo rico para comenzar.');
    return;
  }
  openCustomerForm();
});

productGrid?.addEventListener('click', (event) => {
  const actionButton = event.target.closest('[data-product-action]');
  const addButton = event.target.closest('[data-add-product]');

  if (actionButton) {
    const code = actionButton.dataset.productCode;
    const current = pendingQuantities[code] || 1;
    pendingQuantities[code] = actionButton.dataset.productAction === 'increase' ? current + 1 : Math.max(1, current - 1);
    const quantityLabel = productGrid.querySelector(`[data-product-quantity="${CSS.escape(code)}"]`);
    if (quantityLabel) quantityLabel.textContent = pendingQuantities[code];
    return;
  }

  if (addButton) {
    const code = addButton.dataset.addProduct;
    const quantity = pendingQuantities[code] || 1;
    addProductToCart(code, quantity);
    pendingQuantities[code] = 1;
    addButton.textContent = '✓ Agregado';
    addButton.classList.add('added');
    window.setTimeout(() => {
      if (addButton.isConnected) {
        addButton.textContent = 'Agregar al carrito';
        addButton.classList.remove('added');
      }
    }, 1800);
  }
});

cartItems?.addEventListener('click', (event) => {
  const actionButton = event.target.closest('[data-cart-action]');
  if (!actionButton) return;
  const code = actionButton.dataset.cartCode;
  const action = actionButton.dataset.cartAction;
  if (action === 'remove') removeProductFromCart(code);
  if (action === 'increase') updateCartQuantity(code, 1);
  if (action === 'decrease') updateCartQuantity(code, -1);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (orderLayer && !orderLayer.hidden) closeOrderPanels();
    else closeCart();
  }
});

function setDeliveryType() {
  const selected = customerForm?.querySelector('input[name="deliveryType"]:checked')?.value;
  const isHomeDelivery = selected === 'Domicilio';
  if (addressFields) addressFields.hidden = !isHomeDelivery;
  if (deliveryNote) deliveryNote.hidden = !isHomeDelivery;
  if (isHomeDelivery && deliveryNote) {
    const city = customerForm?.elements.city?.value || '';
    const neighborhood = customerForm?.elements.neighborhood?.value || '';
    if (normalizeCity(neighborhood) === 'terranova') {
      deliveryNote.textContent = 'Domicilio gratis para Terranova.';
    } else if (normalizeCity(city) === 'cali') {
      deliveryNote.textContent = `Valor del domicilio en Cali: ${formatPrice(CALI_DELIVERY_FEE)}. Pedido mínimo en productos: ${formatPrice(CALI_MINIMUM_PRODUCTS)}.`;
    } else if (city.trim()) {
      deliveryNote.textContent = 'El valor del domicilio fuera de Cali se confirmará antes de realizar la entrega.';
    } else {
      deliveryNote.textContent = 'Ingresa la ciudad o municipio para calcular la condición del domicilio.';
    }
  }
  addressFields?.querySelectorAll('input').forEach((input) => {
    input.required = isHomeDelivery;
  });
  renderCart();
}

customerForm?.elements.neighborhood?.addEventListener('input', setDeliveryType);

function openOrderPanel(panel) {
  if (!orderLayer || !panel) return;
  orderLayer.hidden = false;
  customerPanel.hidden = panel !== customerPanel;
  confirmationPanel.hidden = panel !== confirmationPanel;
  if (thankYouPanel) thankYouPanel.hidden = panel !== thankYouPanel;
  if (panel === customerPanel) resetConfirmationState();
  document.body.classList.add('cart-open');
}

function closeOrderPanels() {
  if (!orderLayer) return;
  orderLayer.hidden = true;
  customerPanel.hidden = true;
  confirmationPanel.hidden = true;
  if (thankYouPanel) thankYouPanel.hidden = true;
  document.body.classList.remove('cart-open');
}

function openCustomerForm() {
  closeCart();
  openOrderPanel(customerPanel);
  setDeliveryType();
}

function showFormError(message) {
  if (!formError) return;
  formError.textContent = message;
  formError.hidden = false;
}

function clearFormError() {
  if (formError) formError.hidden = true;
}

function syncWhatsappWithPhone() {
  if (!phoneInput || !whatsappInput || !sameWhatsappInput) return;
  whatsappInput.readOnly = sameWhatsappInput.checked;
  if (sameWhatsappInput.checked) whatsappInput.value = phoneInput.value;
}

function resetConfirmationState() {
  if (whatsappActions) whatsappActions.hidden = true;
  if (confirmedNote) confirmedNote.hidden = true;
  if (confirmOrderButton) {
    confirmOrderButton.hidden = false;
    confirmOrderButton.disabled = false;
    confirmOrderButton.textContent = 'Confirmar pedido';
  }
}

function validPhone(value) {
  return value.replace(/\D/g, '').length >= 7;
}

function validateCustomerForm() {
  if (!customerForm) return false;
  clearFormError();
  setDeliveryType();
  syncWhatsappWithPhone();
  const formData = new FormData(customerForm);
  const deliveryType = formData.get('deliveryType');
  const payment = formData.get('payment');
  const requiredValues = [
    ['fullName', 'Escribe tu nombre completo.'],
    ['phone', 'Escribe un número de celular válido.'],
    ['whatsapp', 'Escribe un número de WhatsApp válido.']
  ];

  for (const [field, message] of requiredValues) {
    const value = String(formData.get(field) || '').trim();
    if (!value) {
      showFormError(message);
      customerForm.elements[field].focus();
      return false;
    }
  }

  if (!validPhone(String(formData.get('phone')))) {
    showFormError('Revisa el número de celular e ingresa un número válido.');
    customerForm.elements.phone.focus();
    return false;
  }
  if (!validPhone(String(formData.get('whatsapp')))) {
    showFormError('Revisa el número de WhatsApp e ingresa un número válido.');
    customerForm.elements.whatsapp.focus();
    return false;
  }
  if (!deliveryType) {
    showFormError('Selecciona un tipo de entrega.');
    return false;
  }
  if (deliveryType === 'Domicilio') {
    const addressRequired = [
      ['city', 'Escribe la ciudad o municipio.'],
      ['neighborhood', 'Escribe el barrio.'],
      ['address', 'Escribe la dirección de entrega.'],
      ['reference', 'Escribe una referencia de la dirección.']
    ];
    for (const [field, message] of addressRequired) {
      if (!String(formData.get(field) || '').trim()) {
        showFormError(message);
        customerForm.elements[field].focus();
        return false;
      }
    }
  }
  const deliveryData = getDeliveryData({ deliveryType, city: formData.get('city'), neighborhood: formData.get('neighborhood') });
  if (deliveryData.isCali && !deliveryData.isTerranova && getCartSubtotal() < CALI_MINIMUM_PRODUCTS) {
    const missing = CALI_MINIMUM_PRODUCTS - getCartSubtotal();
    showFormError(`Para domicilio, el pedido mínimo en productos es de ${formatPrice(CALI_MINIMUM_PRODUCTS)}. Te faltan ${formatPrice(missing)} para completar tu pedido.`);
    return false;
  }
  if (!payment) {
    showFormError('Selecciona un método de pago.');
    return false;
  }

  customerData = Object.fromEntries(formData.entries());
  return true;
}

function renderConfirmation() {
  if (!confirmationContent || !customerData) return;
  resetConfirmationState();
  const productsInCart = getCartProducts();
  const deliveryData = getDeliveryData(customerData);
  const deliveryAddress = customerData.deliveryType === 'Domicilio'
    ? `${customerData.city}, ${customerData.neighborhood}, ${customerData.address}. Referencia: ${customerData.reference}`
    : 'No aplica: recoger pedido';
  confirmationContent.innerHTML = `
    <div class="customer-summary">
      <div><span>Cliente</span><strong>${escapeHtml(customerData.fullName)}</strong></div>
      <div><span>WhatsApp</span><strong>${escapeHtml(customerData.whatsapp)}</strong></div>
      <div><span>Entrega</span><strong>${escapeHtml(customerData.deliveryType)}</strong></div>
      <div><span>Dirección</span><strong>${escapeHtml(deliveryAddress)}</strong></div>
      <div><span>Método de pago</span><strong>${escapeHtml(customerData.payment)}</strong></div>
      ${customerData.notes ? `<div><span>Observaciones</span><strong>${escapeHtml(customerData.notes)}</strong></div>` : ''}
    </div>
    <div class="confirmation-products">
      <h3>PRODUCTOS</h3>
      ${productsInCart.map((product) => `
        <div class="confirmation-product">
          <div><strong>${escapeHtml(product.name)}</strong><span>${product.quantity} × ${formatPrice(product.price)}</span></div>
          <strong>${formatPrice(Number(product.price) * product.quantity)}</strong>
        </div>
      `).join('')}
    </div>
    <div class="confirmation-totals">
      <div><span>Subtotal productos</span><strong>${formatPrice(getCartSubtotal())}</strong></div>
      <div><span>Domicilio</span><strong>${deliveryData.label}</strong></div>
      <div><span>Total productos</span><strong>${formatPrice(deliveryData.total)}</strong></div>
    </div>
  `;
}

customerForm?.querySelectorAll('input[name="deliveryType"]').forEach((input) => {
  input.addEventListener('change', setDeliveryType);
});

customerForm?.elements.city?.addEventListener('input', () => {
  setDeliveryType();
});

sameWhatsappInput?.addEventListener('change', syncWhatsappWithPhone);
phoneInput?.addEventListener('input', () => {
  if (sameWhatsappInput?.checked) syncWhatsappWithPhone();
});
customerForm?.addEventListener('input', (event) => {
  if (event.target === phoneInput && sameWhatsappInput?.checked) syncWhatsappWithPhone();
});

customerForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!validateCustomerForm()) return;
  renderConfirmation();
  openOrderPanel(confirmationPanel);
});

document.querySelectorAll('[data-order-close]').forEach((button) => {
  button.addEventListener('click', closeOrderPanels);
});

document.querySelector('[data-form-back]')?.addEventListener('click', () => {
  closeOrderPanels();
  openCart();
});

document.querySelector('[data-edit-order]')?.addEventListener('click', () => {
  openOrderPanel(customerPanel);
  setDeliveryType();
});

document.querySelector('[data-confirm-order]')?.addEventListener('click', () => {
  if (!validateCustomerForm() || !getCartProducts().length) return;
  renderConfirmation();
  if (confirmOrderButton) {
    confirmOrderButton.hidden = true;
  }
  if (confirmedNote) confirmedNote.hidden = false;
  if (whatsappActions) whatsappActions.hidden = false;
  showMessage('Pedido listo para enviar.');
});

function buildWhatsappMessage() {
  if (!customerData) return '';
  const productsInCart = getCartProducts();
  const phoneDigits = String(customerData.phone || '').replace(/\D/g, '');
  const whatsappDigits = String(customerData.whatsapp || '').replace(/\D/g, '');
  const samePhone = phoneDigits && phoneDigits === whatsappDigits;
  const message = [
    '*NUEVO PEDIDO | MECATICO Puro Antojo*',
    '',
    `*Cliente:* ${customerData.fullName}`,
    `*WhatsApp:* ${customerData.whatsapp}`,
    ...(samePhone ? [] : [`*Celular:* ${customerData.phone}`]),
    `*Entrega:* ${customerData.deliveryType}`,
    ...(customerData.deliveryType === 'Domicilio' ? [
      '',
      `*Dirección:* ${customerData.city} - ${customerData.neighborhood}`,
      customerData.address,
      `*Referencia:* ${customerData.reference}`
    ] : []),
    '',
    `*Pago:* ${customerData.payment}`,
    '',
    '*PEDIDO*',
    '',
    ...productsInCart.flatMap((product) => [
      `${product.quantity} x ${product.name}`,
      `${product.presentation}${product.weight ? ` ${product.weight}` : ''} | ${formatPrice(product.price)} c/u`,
      `*Subtotal: ${formatPrice(Number(product.price) * product.quantity)}*`,
      ''
    ]),
    `*Subtotal productos:* ${formatPrice(getCartSubtotal())}`,
    `*Domicilio:* ${getDeliveryData(customerData).label}`,
    `${getDeliveryData(customerData).isConfirmed ? '*TOTAL:*' : '*TOTAL productos:*'} ${formatPrice(getDeliveryData(customerData).total)}`,
    ...(String(customerData.notes || '').trim() ? [`*Observación:* ${String(customerData.notes).trim()}`] : []),
    '',
    '*Gracias por comprar en Mecatico Puro Antojo*',
    '*Un mundo de sabor para compartir.*'
  ];

  return message.filter((line, index, lines) => !(line === '' && lines[index - 1] === '')).join('\n');
}

function openWhatsapp(number) {
  const message = buildWhatsappMessage();
  if (!message) return;
  const url = `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
  const whatsappWindow = window.open(url, '_blank', 'noopener,noreferrer');
  clearAfterWhatsapp();
  if (!whatsappWindow) {
    sessionStorage.setItem('mecatico-thank-you', '1');
    window.location.assign(url);
  }
}

document.querySelector('[data-whatsapp-main]')?.addEventListener('click', () => openWhatsapp(WHATSAPP_MAIN));
document.querySelector('[data-whatsapp-copy]')?.addEventListener('click', () => openWhatsapp(WHATSAPP_COPY));

function clearAfterWhatsapp() {
  cart = [];
  localStorage.removeItem(CART_STORAGE_KEY);
  customerForm?.reset();
  customerData = null;
  pendingQuantities = {};
  resetConfirmationState();
  if (sameWhatsappInput) sameWhatsappInput.checked = false;
  syncWhatsappWithPhone();
  setDeliveryType();
  renderCart();
  if (orderLayer) orderLayer.hidden = false;
  if (customerPanel) customerPanel.hidden = true;
  if (confirmationPanel) confirmationPanel.hidden = true;
  if (thankYouPanel) thankYouPanel.hidden = false;
  document.body.classList.add('cart-open');
}

document.querySelector('[data-continue-shopping]')?.addEventListener('click', () => {
  closeOrderPanels();
  document.querySelector('#productos')?.scrollIntoView({ behavior: 'smooth' });
});

if (sessionStorage.getItem('mecatico-thank-you') === '1') {
  sessionStorage.removeItem('mecatico-thank-you');
  showThankYouAfterReturn();
}

function showThankYouAfterReturn() {
  if (!orderLayer || !thankYouPanel) return;
  orderLayer.hidden = false;
  customerPanel.hidden = true;
  confirmationPanel.hidden = true;
  thankYouPanel.hidden = false;
  document.body.classList.add('cart-open');
}
