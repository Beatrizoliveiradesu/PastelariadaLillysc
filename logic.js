(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PastelariaLogic = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORE_INFO = {
    name: 'Pastelaria da Lili | Aririú',
    slogan: 'O MELHOR PASTEL DA REGIÃO',
    instagramHandle: '@pastelariadalilisc',
    instagramUrl: 'https://instagram.com/pastelariadalilisc',
    location: 'Bairro Aririú',
    hoursText: '18:00 às 23:59, de sexta a quarta-feira',
    closedDayText: 'Fechado às quintas-feiras',
    whatsappDisplay: '+55 48 98410-6074',
    whatsappNumber: '5548984106074',
    whatsappBaseUrl: 'https://wa.me/5548984106074',
    timeZone: 'America/Sao_Paulo',
    unitPrice: 19.9
  };

  const SALGADOS_FLAVORS = [
    'Carne',
    'Carne com Queijo',
    'Carne com Catupiry',
    'Carne com Calabresa',
    'Carne com Ovo',
    'Carne com Bacon',
    'Carne com Palmito',
    'Carne com Azeitona',
    'Carne com Cheddar',
    'Frango',
    'Frango com Queijo',
    'Frango com Catupiry',
    'Frango com Cheddar',
    'Frango com Palmito',
    'Frango com Azeitona',
    'Frango com Bacon',
    'Frango com Milho e Bacon',
    'Calabresa',
    'Calabresa com Queijo',
    'Calabresa com Azeitona',
    'Calabresa com Cheddar',
    'Calabresa com Ovo',
    'Calabresa com Catupiry',
    'Presunto e Queijo'
  ];

  const MENU_ITEMS = SALGADOS_FLAVORS.map((name, index) => ({
    id: `pastel-${index + 1}`,
    order: index + 1,
    name,
    price: STORE_INFO.unitPrice,
    category: 'Pastéis Salgados Tradicionais',
    prepNote: 'Frito na hora'
  }));

  const PAYMENT_METHODS = ['Pix', 'Cartão', 'Dinheiro'];

  function formatBRL(value) {
    const safeValue = Number.isFinite(Number(value)) ? Number(value) : 0;
    const formatted = safeValue.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    return `R$ ${formatted}`;
  }

  function formatTroco(rawValue) {
    const text = String(rawValue || '').trim();
    if (!text) return '';

    const cleaned = text.replace(/^r\$\s*/i, '').trim();
    if (/^\d+(?:[.,]\d{1,2})?$/.test(cleaned)) {
      const numeric = Number(cleaned.replace(',', '.'));
      if (Number.isFinite(numeric)) {
        return formatBRL(numeric);
      }
    }
    return text;
  }

  function getSaoPauloParts(date = new Date()) {
    const targetDate = date instanceof Date ? date : new Date(date);
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: STORE_INFO.timeZone,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    });

    const parts = formatter.formatToParts(targetDate);
    const map = {};
    for (const part of parts) {
      map[part.type] = part.value;
    }

    const hour = Number(map.hour) % 24;
    const minute = Number(map.minute);

    return {
      weekday: map.weekday,
      hour,
      minute
    };
  }

  function getStoreStatus(date = new Date()) {
    const { weekday, hour, minute } = getSaoPauloParts(date);
    const formattedNow = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    const isThursday = weekday === 'Thu';
    const isWithinOpenHours = hour >= 18 && hour <= 23;

    if (isThursday) {
      return {
        isOpen: false,
        isThursday: true,
        currentTime: formattedNow,
        badgeLabel: 'Fechado hoje',
        scheduleNote: 'Fechado às quintas-feiras • Abre sexta às 18:00',
        bannerMessage:
          'Estamos fechados hoje (quinta-feira). Você já pode montar seu pedido normalmente e enviar no WhatsApp para combinar para o próximo horário de funcionamento (sexta, das 18:00 às 23:59).'
      };
    }

    if (isWithinOpenHours) {
      return {
        isOpen: true,
        isThursday: false,
        currentTime: formattedNow,
        badgeLabel: 'Aberto agora',
        scheduleNote: 'Atendendo hoje até 23:59',
        bannerMessage: ''
      };
    }

    return {
      isOpen: false,
      isThursday: false,
      currentTime: formattedNow,
      badgeLabel: 'Fechado agora',
      scheduleNote: 'Abre hoje às 18:00 (18:00 às 23:59)',
      bannerMessage:
        'Estamos fechados no momento (funcionamento das 18:00 às 23:59, de sexta a quarta-feira). Mas fique à vontade para montar seu pedido agora!'
    };
  }

  function calculateCartSummary(cartMap) {
    const items = [];
    let totalQty = 0;
    let subtotal = 0;

    for (const item of MENU_ITEMS) {
      const entry = cartMap && cartMap[item.id];
      const qty = entry && Number(entry.qty) > 0 ? Math.floor(Number(entry.qty)) : 0;
      if (qty > 0) {
        const lineSubtotal = Number((qty * item.price).toFixed(2));
        totalQty += qty;
        subtotal = Number((subtotal + lineSubtotal).toFixed(2));
        items.push({
          id: item.id,
          name: item.name,
          price: item.price,
          qty,
          obs: typeof entry.obs === 'string' ? entry.obs : '',
          lineSubtotal
        });
      }
    }

    return {
      items,
      totalQty,
      subtotal
    };
  }

  function validateOrder(order, cartItems) {
    const errors = {};
    const data = order || {};
    const items = Array.isArray(cartItems) ? cartItems : [];

    if (items.length === 0) {
      errors.items = 'Adicione pelo menos 1 pastel antes de enviar o pedido.';
    }

    const nome = String(data.nome || '').trim();
    if (!nome) {
      errors.nome = 'Digite seu nome para sabermos quem está pedindo.';
    }

    const modo = data.modo;
    if (modo !== 'entrega' && modo !== 'retirada') {
      errors.modo = 'Escolha se o pedido é para Entrega ou Retirada.';
    }

    if (modo === 'entrega') {
      const endereco = String(data.endereco || '').trim();
      const bairro = String(data.bairro || '').trim();

      if (!endereco) {
        errors.endereco = 'Informe o endereço de entrega (rua e número).';
      }
      if (!bairro) {
        errors.bairro = 'Informe o bairro para a entrega.';
      }
    }

    if (!PAYMENT_METHODS.includes(data.pagamento)) {
      errors.pagamento = 'Escolha uma forma de pagamento: Pix, Cartão ou Dinheiro.';
    }

    const orderedKeys = ['items', 'nome', 'modo', 'endereco', 'bairro', 'pagamento'];
    const firstErrorField = orderedKeys.find((key) => Boolean(errors[key])) || null;

    return {
      valid: Object.keys(errors).length === 0,
      errors,
      firstErrorField
    };
  }

  function buildWhatsAppMessage(order, cartItems) {
    const items = Array.isArray(cartItems) ? cartItems : [];
    const data = order || {};
    const isEntrega = data.modo === 'entrega';

    let subtotal = 0;
    const lines = [
      'Olá, Pastelaria da Lili! 😊 Quero fazer um pedido:',
      '🧾 *Meu pedido*'
    ];

    for (const item of items) {
      const qty = Math.max(1, Math.floor(Number(item.qty) || 1));
      const price = Number(item.price || STORE_INFO.unitPrice);
      const lineTotal = Number((qty * price).toFixed(2));
      subtotal = Number((subtotal + lineTotal).toFixed(2));

      lines.push(`• ${qty}x ${item.name} — ${formatBRL(lineTotal)}`);
      const obs = String(item.obs || '').trim();
      if (obs) {
        lines.push(`↳ Obs: ${obs}`);
      }
    }

    lines.push(`💰 Subtotal: ${formatBRL(subtotal)}`);

    if (isEntrega) {
      lines.push('🛵 Entrega: a combinar');
      lines.push(`💰 *Total: ${formatBRL(subtotal)}* (+ entrega a combinar)`);
    } else {
      lines.push(`💰 *Total: ${formatBRL(subtotal)}*`);
    }

    lines.push(`👤 Nome: ${String(data.nome || '').trim()}`);

    if (isEntrega) {
      lines.push('🛵 Entrega');
      lines.push(`📍 Endereço: ${String(data.endereco || '').trim()} — ${String(data.bairro || '').trim()}`);
    } else {
      lines.push('🏪 Retirada');
    }

    const pagamento = String(data.pagamento || '').trim();
    const trocoFormatted = pagamento === 'Dinheiro' ? formatTroco(data.troco) : '';
    if (pagamento === 'Dinheiro' && trocoFormatted) {
      lines.push(`💳 Pagamento: Dinheiro (troco para ${trocoFormatted})`);
    } else {
      lines.push(`💳 Pagamento: ${pagamento}`);
    }

    const observacao = String(data.observacao || '').trim();
    if (observacao) {
      lines.push(`📝 Observação: ${observacao}`);
    }

    return lines.join('\n');
  }

  function buildWhatsAppUrl(message) {
    return `${STORE_INFO.whatsappBaseUrl}?text=${encodeURIComponent(message)}`;
  }

  return {
    STORE_INFO,
    SALGADOS_FLAVORS,
    MENU_ITEMS,
    PAYMENT_METHODS,
    formatBRL,
    formatTroco,
    getSaoPauloParts,
    getStoreStatus,
    calculateCartSummary,
    validateOrder,
    buildWhatsAppMessage,
    buildWhatsAppUrl
  };
}));
