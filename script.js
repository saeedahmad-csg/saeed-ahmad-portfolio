/* ─────────────────────────────────────────────────────────────
   script.js — Portfolio interactions
   ───────────────────────────────────────────────────────────── */

(() => {
  'use strict';

  /* ── Loader ─────────────────────────────────────────────── */
  const loader = document.getElementById('loader');
  window.addEventListener('load', () => {
    if (loader) loader.classList.add('gone');
  });

  /* ── Active nav + progress bar ───────────────────────────── */
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.nav a');

  let scrollTicking = false;
  function onScroll() {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(() => {
      // active nav link
      let current = '';
      sections.forEach(sec => {
        if (window.scrollY >= sec.offsetTop - 120) current = sec.id;
      });
      navLinks.forEach(a => {
        a.classList.toggle('active', a.getAttribute('href') === '#' + current);
      });

      // progress bar
      const maxScroll = document.body.scrollHeight - window.innerHeight;
      const pct = maxScroll > 0 ? window.scrollY / maxScroll : 0;
      const pf = document.getElementById('pf');
      if (pf) pf.style.strokeDashoffset = 1 - pct;
      const prog = document.getElementById('prog');
      if (prog) prog.classList.toggle('show', window.scrollY > 400);
      scrollTicking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ── Progress / back-to-top ──────────────────────────────── */
  const prog = document.getElementById('prog');
  if (prog) {
    prog.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  /* ── Burger menu ─────────────────────────────────────────── */
  const burger = document.getElementById('burger');
  const nav    = document.getElementById('main-nav');
  if (burger && nav) {
    burger.addEventListener('click', () => {
      const open = burger.getAttribute('aria-expanded') === 'true';
      burger.setAttribute('aria-expanded', !open);
      nav.classList.toggle('open', !open);
      document.body.style.overflow = !open ? 'hidden' : '';
    });
    nav.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        burger.setAttribute('aria-expanded', 'false');
        nav.classList.remove('open');
        document.body.style.overflow = '';
      });
    });
  }

  /* ── Reveal on scroll (IntersectionObserver) ─────────────── */
  const reveals = document.querySelectorAll('[data-reveal]');
  const revealObs = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const siblings = entry.target.parentElement
          ? [...entry.target.parentElement.querySelectorAll('[data-reveal]')]
          : [];
        const idx = siblings.indexOf(entry.target);
        const delay = Math.min(idx * 80, 400);
        setTimeout(() => {
          entry.target.classList.add('visible');
        }, delay);
        revealObs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
  reveals.forEach(el => revealObs.observe(el));

  /* ── Hero headline word-by-word reveal ───────────────────── */
  const heroWords = document.querySelectorAll('.hero-h .w');
  heroWords.forEach((w, i) => {
    setTimeout(() => w.classList.add('in'), 500 + i * 150);
  });

  /* ── Tilt with smooth interpolation ──────────────────────── */
  function applyTilt(card, maxRotate) {
    let ticking = false;
    card.addEventListener('mousemove', (e) => {
      if (!ticking) {
        requestAnimationFrame(() => {
          const rect = card.getBoundingClientRect();
          const x = (e.clientX - rect.left) / rect.width  - .5;
          const y = (e.clientY - rect.top)  / rect.height - .5;
          card.style.transition = 'transform .15s ease-out, box-shadow .35s cubic-bezier(.16,1,.3,1)';
          card.style.transform = `perspective(900px) translateY(-8px) rotateX(${-y * maxRotate}deg) rotateY(${x * maxRotate}deg)`;
          ticking = false;
        });
        ticking = true;
      }
    });
    card.addEventListener('mouseleave', () => {
      card.style.transition = 'transform .45s cubic-bezier(.16,1,.3,1), box-shadow .45s cubic-bezier(.16,1,.3,1)';
      card.style.transform = '';
    });
  }

  document.querySelectorAll('.skill-card').forEach(card => applyTilt(card, 6));
  document.querySelectorAll('.proj-card:not(.featured), .contact-fast-card').forEach(card => applyTilt(card, 5));

  /* ── Marquee: pause on hover ─────────────────────────────── */
  const mqt = document.querySelector('.mq-t');
  if (mqt) {
    mqt.addEventListener('mouseenter', () => mqt.style.animationPlayState = 'paused');
    mqt.addEventListener('mouseleave', () => mqt.style.animationPlayState = '');
  }

  /* ── Contact Form (AJAX submission) ──────────────────────── */
  const contactForm = document.getElementById('contact-form');
  const formStatus  = document.getElementById('form-status');
  const submitBtn   = document.getElementById('form-submit-btn');

  if (contactForm && formStatus && submitBtn) {
    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const originalBtnHTML = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span>Sending Inquiry...</span><i>⏳</i>';
      formStatus.className = 'form-status';
      formStatus.style.display = 'none';

      try {
        const formData = new FormData(contactForm);
        const response = await fetch(contactForm.action, {
          method: 'POST',
          body: formData,
          headers: { 'Accept': 'application/json' }
        });

        if (response.ok) {
          formStatus.className = 'form-status success';
          formStatus.textContent = 'Thank you! Your project inquiry has been sent to Saeed Ahmad. I will review your requirements and respond shortly.';
          contactForm.reset();
        } else {
          throw new Error('Network response not ok');
        }
      } catch (err) {
        formStatus.className = 'form-status error';
        formStatus.textContent = 'Could not send right now. Please try again or refresh the page.';
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnHTML;
      }
    });
  }

  /* ── Interactive Spotlight (cursor glow tracking) ────────── */
  let mouseFrame;
  window.addEventListener('mousemove', (e) => {
    if (mouseFrame) cancelAnimationFrame(mouseFrame);
    mouseFrame = requestAnimationFrame(() => {
      document.documentElement.style.setProperty('--mouse-x', `${e.clientX}px`);
      document.documentElement.style.setProperty('--mouse-y', `${e.clientY}px`);
    });
  }, { passive: true });

  /* ── Smooth Number Counter on Scroll ─────────────────────── */
  const counterElements = document.querySelectorAll('[data-counter]');
  if ('IntersectionObserver' in window && counterElements.length > 0) {
    const counterObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        observer.unobserve(el);

        const target = parseFloat(el.getAttribute('data-counter')) || 0;
        const decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);
        const prefix = el.getAttribute('data-prefix') || '';
        const suffix = el.getAttribute('data-suffix') || '';
        const duration = 1400; // ms
        const startTime = performance.now();

        function updateCounter(currentTime) {
          const elapsed = currentTime - startTime;
          const progress = Math.min(elapsed / duration, 1);
          // Ease out cubic: 1 - pow(1 - progress, 3)
          const easeProgress = 1 - Math.pow(1 - progress, 3);
          const currentVal = (target * easeProgress).toFixed(decimals);

          el.textContent = `${prefix}${currentVal}${suffix}`;

          if (progress < 1) {
            requestAnimationFrame(updateCounter);
          } else {
            el.textContent = `${prefix}${target.toFixed(decimals)}${suffix}`;
          }
        }

        requestAnimationFrame(updateCounter);
      });
    }, { threshold: 0.3 });

    counterElements.forEach(el => counterObserver.observe(el));
  }

})();

// Copy Email button handler
const copyEmailBtn = document.getElementById('copyEmailBtn');
if (copyEmailBtn) {
  copyEmailBtn.addEventListener('click', () => {
    const email = copyEmailBtn.dataset.email;
    if (!email) return;
    navigator.clipboard.writeText(email).then(() => {
      copyEmailBtn.textContent = 'Copied!';
      copyEmailBtn.classList.add('copied');
      setTimeout(() => {
        copyEmailBtn.textContent = 'Copy Email';
        copyEmailBtn.classList.remove('copied');
      }, 2000);
    });
  });
}

// Contact form -> FormSubmit (saeedahmad.csg@gmail.com)
const contactForm = document.getElementById('contactForm');
if (contactForm) {
  contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('cfSubmitBtn');
    const status = document.getElementById('cfStatus');
    const formData = new FormData(contactForm);
    formData.append('_subject', 'New Portfolio Inquiry');

    btn.disabled = true;
    btn.querySelector('span').textContent = 'Sending...';
    status.textContent = '';

    try {
      const res = await fetch('https://formsubmit.co/ajax/saeedahmad.csg@gmail.com', {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: formData,
      });
      if (res.ok) {
        status.textContent = 'Message sent! I will get back to you soon.';
        status.style.color = '#16a34a';
        contactForm.reset();
      } else {
        throw new Error('Request failed');
      }
    } catch {
      status.textContent = 'Could not send right now. Please email saeedahmad.csg@gmail.com directly.';
      status.style.color = '#dc2626';
    } finally {
      btn.disabled = false;
      btn.querySelector('span').textContent = 'Send Message';
    }
  });
}


/* ─── PORTFOLIO RAG FAQ CHATBOT ─────────────────────────────── */
(function initPortfolioChat() {
  const instances = document.querySelectorAll('[data-chat-instance]');
  if (!instances.length) return;

  const chatFab = document.getElementById('chatFab');
  const chatDrawer = document.getElementById('chatDrawer');
  const chatClose = document.getElementById('chatClose');

  const state = {
    isLoading: false,
    messages: [
      {
        role: 'assistant',
        text: "Hi! I'm Saeed's AI assistant. Ask me anything about services, pricing, timelines, or how we can automate your business."
      }
    ]
  };

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatBotText(text) {
    let html = escapeHtml(text).replace(/\n/g, '<br>');
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(
      /(\+?92\s?344\s?8725255)/g,
      '<a href="https://wa.me/923448725255" target="_blank" rel="noopener noreferrer">$1</a>'
    );
    html = html.replace(
      /\b(Contact form)\b/gi,
      '<a href="#contact">$1</a>'
    );
    return html;
  }

  function renderAll() {
    instances.forEach((inst) => {
      const box = inst.querySelector('[data-chat-messages]');
      const input = inst.querySelector('[data-chat-input]');
      const sendBtn = inst.querySelector('.chat-send');
      if (!box) return;

      const msgHtml = state.messages
        .map((m) => {
          const cls = m.role === 'user' ? 'msg user-msg' : 'msg bot-msg';
          const content = m.role === 'user' ? escapeHtml(m.text) : formatBotText(m.text);
          return `<div class="${cls}"><span>${content}</span></div>`;
        })
        .join('');

      const typingHtml = state.isLoading
        ? '<div class="msg bot-msg typing"><span><span class="dot"></span><span class="dot"></span><span class="dot"></span></span></div>'
        : '';

      box.innerHTML = msgHtml + typingHtml;
      box.scrollTop = box.scrollHeight;

      if (input) input.disabled = state.isLoading;
      if (sendBtn) sendBtn.disabled = state.isLoading;
    });
  }

  async function sendMessage(rawText) {
    const text = rawText.trim();
    if (!text || state.isLoading) return;

    const history = state.messages.slice(-6);
    state.messages.push({ role: 'user', text });
    state.isLoading = true;
    renderAll();

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'Chat request failed');
      }

      state.messages.push({ role: 'assistant', text: data.reply });
    } catch (err) {
      state.messages.push({
        role: 'assistant',
        text: "I couldn't reach the live AI server right now. Please message Saeed directly on WhatsApp (+92 344 8725255) or use the Contact form below."
      });
    } finally {
      state.isLoading = false;
      renderAll();
    }
  }

  instances.forEach((inst) => {
    const form = inst.querySelector('[data-chat-form]');
    const input = inst.querySelector('[data-chat-input]');
    const chips = inst.querySelectorAll('.chat-chip');

    if (form && input) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const val = input.value;
        input.value = '';
        sendMessage(val);
      });
    }

    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        const prompt = chip.getAttribute('data-prompt') || chip.textContent;
        sendMessage(prompt);
      });
    });
  });

  if (chatFab) {
    chatFab.addEventListener('click', () => {
      const heroChat = document.querySelector('[data-chat-instance="hero"]');
      if (heroChat) {
        heroChat.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const heroInput = heroChat.querySelector('[data-chat-input]');
        setTimeout(() => heroInput && heroInput.focus(), 450);
      }
    });
  }

  const chatWidget = document.getElementById('chatWidget');
  function syncFloatingVisibility() {
    if (!chatWidget) return;
    chatWidget.classList.toggle('show', window.scrollY > 420);
  }
  window.addEventListener('scroll', syncFloatingVisibility, { passive: true });
  syncFloatingVisibility();

  renderAll();
})();
