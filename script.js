document.querySelector('#year').textContent = new Date().getFullYear();
const buttons = document.querySelectorAll('.filter');
const cards = document.querySelectorAll('.work-card');
buttons.forEach(button => button.addEventListener('click', () => {
  buttons.forEach(item => {item.classList.remove('active'); item.setAttribute('aria-pressed','false');});
  button.classList.add('active'); button.setAttribute('aria-pressed','true');
  cards.forEach(card => {card.hidden = button.dataset.filter !== 'todos' && card.dataset.category !== button.dataset.filter;});
}));
const dialog = document.querySelector('#video-dialog');
const video = dialog.querySelector('video');
document.querySelector('#open-video').addEventListener('click', () => dialog.showModal());
document.querySelector('#close-video').addEventListener('click', () => {video.pause();dialog.close()});
dialog.addEventListener('click', event => {if(event.target === dialog){video.pause();dialog.close()}});
dialog.addEventListener('close', () => video.pause());


// Contadores que se activan una sola vez al entrar en pantalla.
(() => {
  const numbers = [...document.querySelectorAll('.count-up')];
  if (!numbers.length) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;

  const format = new Intl.NumberFormat('es-AR');
  const duration = 1150;
  const animate = (node) => {
    const target = Number(node.dataset.count);
    const prefix = node.dataset.prefix || '';
    const finalLabel = node.dataset.final || `${prefix}${format.format(target)}`;
    let started = null;
    const step = (timestamp) => {
      if (started === null) started = timestamp;
      const t = Math.min((timestamp - started) / duration, 1);
      const easeOut = 1 - (1 - t) ** 3;
      const current = Math.round(target * easeOut);
      node.textContent = t >= 1 ? finalLabel : `${prefix}${format.format(current)}`;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      animate(entry.target);
    }
  }, { threshold: 0.45 });
  numbers.forEach(node => observer.observe(node));
})();

// Precios base en USD (data-usd), presentados en ARS al valor de venta MEP.
// No se inventa una cotización: si no hay una referencia reciente, se consulta por Instagram.
(() => {
  const status = document.querySelector('#quote-status');
  if (!status) return;
  const priceCards = [...document.querySelectorAll('.price-card')];
  const endpoint = 'https://dolarapi.com/v1/dolares/bolsa';
  const cacheKey = 'bysofi.mep.venta.v1';
  const maxAge = 7 * 24 * 60 * 60 * 1000;
  const money = new Intl.NumberFormat('es-AR', {style:'currency',currency:'ARS',maximumFractionDigits:0});
  const dateFormat = new Intl.DateTimeFormat('es-AR', {dateStyle:'short',timeStyle:'short',timeZone:'America/Argentina/Buenos_Aires'});
  const valid = quote => quote && typeof quote.venta === 'number' && Number.isFinite(quote.venta) && quote.venta > 0 && Number.isFinite(Date.parse(quote.fechaActualizacion)) && Date.now() - Date.parse(quote.fechaActualizacion) <= maxAge && Date.parse(quote.fechaActualizacion) <= Date.now() + 300000;
  const showQuote = (quote, cached = false) => {
    for (const card of priceCards) {
      const old = card.querySelector('.old-price');
      const current = card.querySelector('.price');
      const savings = card.querySelector('.price-saving');
      const previous = Math.round(Number(old.dataset.usd) * quote.venta);
      const promo = Math.round(Number(current.dataset.usd) * quote.venta);
      old.textContent = money.format(previous);
      old.hidden = false;
      current.textContent = money.format(promo);
      current.classList.add('has-quote');
      savings.textContent = `Ahorrá ${money.format(previous - promo)}`;
      savings.hidden = false;
    }
    status.textContent = `${cached ? 'Última cotización disponible' : 'Cotización de referencia'}: ${dateFormat.format(new Date(quote.fechaActualizacion))} (hora argentina). Fuente: `;
    const source = document.createElement('a');
    source.href = 'https://dolarapi.com/docs/argentina/operations/get-dolar-bolsa';
    source.target = '_blank'; source.rel = 'noopener noreferrer'; source.textContent = 'DolarApi';
    status.append(source, '.');
  };
  let cached;
  try { cached = JSON.parse(localStorage.getItem(cacheKey)); } catch (_) { /* almacenamiento no disponible */ }
  if (valid(cached)) showQuote(cached, true);
  const load = async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(endpoint, {signal:controller.signal,cache:'no-cache',credentials:'omit',referrerPolicy:'no-referrer'});
      if (!response.ok) throw new Error('Cotización no disponible');
      const quote = await response.json();
      if (!valid(quote)) throw new Error('Cotización inválida o antigua');
      if (valid(cached) && Date.parse(cached.fechaActualizacion) > Date.parse(quote.fechaActualizacion)) { showQuote(cached, true); return; }
      cached = {venta:quote.venta,fechaActualizacion:quote.fechaActualizacion};
      showQuote(cached);
      try { localStorage.setItem(cacheKey, JSON.stringify(cached)); } catch (_) { /* la página sigue funcionando */ }
    } catch (_) {
      if (valid(cached)) showQuote(cached, true);
      else {
        for (const card of priceCards) {
          card.querySelector('.old-price').hidden = true;
          card.querySelector('.price-saving').hidden = true;
          const current = card.querySelector('.price');
          current.classList.remove('has-quote'); current.textContent = 'Consultar precio';
        }
        status.textContent = 'No pudimos actualizar la cotización. Consultame por Instagram para confirmar el precio en pesos.';
      }
    } finally { clearTimeout(timeout); }
  };
  load();
})();
