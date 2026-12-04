// i18n система
const translations = {};
let currentLang = localStorage.getItem('lang') || 'en';
let currentTheme = localStorage.getItem('theme') === 'dark' ? 'dark' : 'light';

function updateThemeToggle() {
    const button = document.querySelector('.theme-toggle');
    if (!button) return;

    const isDark = currentTheme === 'dark';
    const key = isDark ? 'theme.switchLight' : 'theme.switchDark';
    const fallback = isDark ? 'Switch to light theme' : 'Switch to dark theme';
    button.setAttribute('aria-label', translations[currentLang]?.[key] || fallback);
    button.setAttribute('aria-pressed', String(isDark));
}

function setTheme(theme) {
    currentTheme = theme;
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
    updateThemeToggle();
}

setTheme(currentTheme);
let themeTransitionRunning = false;
document.querySelector('.theme-toggle')?.addEventListener('click', async event => {
    if (themeTransitionRunning) return;

    const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        setTheme(nextTheme);
        return;
    }

    const root = document.documentElement;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const start = `circle(0px at ${x}px ${y}px)`;
    themeTransitionRunning = true;
    root.dataset.themeTransition = 'active';
    root.style.setProperty('--theme-reveal-start', start);
    root.style.setProperty('--theme-reveal-end', `circle(${radius}px at ${x}px ${y}px)`);

    try {
        const transition = document.startViewTransition(() => setTheme(nextTheme));
        // CSS starts the reveal with the browser's first transition frame.
        transition.ready.catch(() => {});
        await transition.finished;
    } catch {
        setTheme(nextTheme);
    } finally {
        delete root.dataset.themeTransition;
        root.style.removeProperty('--theme-reveal-start');
        root.style.removeProperty('--theme-reveal-end');
        themeTransitionRunning = false;
    }
});

async function loadTranslations(lang) {
    if (!translations[lang]) {
        try {
            const response = await fetch(`locales/${lang}.json`);
            if (!response.ok) throw new Error('Translation file not found');
            translations[lang] = await response.json();
        } catch (error) {
            console.error(`Failed to load translations for ${lang}:`, error);
            return {};
        }
    }
    return translations[lang];
}

async function setLanguage(lang) {
    currentLang = lang;
    localStorage.setItem('lang', lang);
    
    const t = await loadTranslations(lang);
    if (lang !== currentLang) return;
    
    // Обновить все элементы с data-i18n
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.dataset.i18n;
        if (t[key]) {
            // Заменить \n на <br> для переносов строк
            el.innerHTML = t[key].replace(/\n/g, '<br>');
        }
    });
    
    // Обновить lang атрибут у html
    document.documentElement.lang = lang;
    
    // Обновить title страницы, если есть перевод
    if (t['case.page.title'] && !document.querySelector('title[data-i18n]')) {
        document.title = t['case.page.title'];
    }
    
    // Обновить активную кнопку
    document.querySelectorAll('.lang-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.lang === lang);
        btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang));
    });

    document.querySelectorAll('[data-i18n-aria]').forEach(el => {
        const label = t[el.dataset.i18nAria];
        if (label) el.setAttribute('aria-label', label);
    });
    updateThemeToggle();

    const scrollTopBtn = document.querySelector('.footer-scroll-top');
    if (scrollTopBtn && t['footer.scrollTop']) {
        scrollTopBtn.setAttribute('aria-label', t['footer.scrollTop']);
        scrollTopBtn.setAttribute('title', t['footer.scrollTop']);
    }
}

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', async () => {
    // Загрузить сохранённый язык или использовать язык по умолчанию
    await setLanguage(currentLang);
    
    // Слушатели для кнопок переключения языка
    document.querySelectorAll('.lang-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            setLanguage(btn.dataset.lang);
        });
    });
});

// Smooth scroll для кнопок (если они есть на странице)
document.querySelector('#live-activity-button')?.addEventListener('click', () => {
    document.querySelector('#case-cta')?.scrollIntoView({ behavior: 'smooth' });
});

document.querySelector('#currency-converter-button')?.addEventListener('click', () => {
    document.querySelector('#results-impact')?.scrollIntoView({ behavior: 'smooth' });
});

document.querySelector('.case-button-cta')?.addEventListener('click', () => {
    document.querySelector('#results-impact')?.scrollIntoView({ behavior: 'smooth' });
});

document.querySelector('.footer-scroll-top')?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
});

// Portrait stack: automatic cycling, with click/tap and keyboard support.
const portrait = document.querySelector('.hero-portrait');
if (portrait) {
    const cards = [...portrait.querySelectorAll('.portrait-card')];
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let current = 0;
    let cycling = false;
    let hovering = false;
    let timer;
    let ready = false;

    function arrangePortraits() {
        cards.forEach((card, index) => {
            const position = (index - current + cards.length) % cards.length;
            card.dataset.place = String(Math.min(position, 3));
            card.style.zIndex = String(cards.length - position);
        });
    }

    function schedulePortrait() {
        clearTimeout(timer);
        if (!ready || reducedMotion.matches || document.hidden || hovering || portrait.matches(':focus-within') || portrait.classList.contains('is-touch-active')) return;
        timer = setTimeout(nextPortrait, 4500);
    }

    function nextPortrait() {
        if (!ready || cycling) return;
        clearTimeout(timer);
        cycling = true;
        const leaving = cards[current];
        if (!reducedMotion.matches) leaving.setAttribute('data-leaving', '');

        setTimeout(() => {
            // Recycle the outgoing card behind the stack without flying it back.
            leaving.style.transition = 'none';
            leaving.removeAttribute('data-leaving');
            current = (current + 1) % cards.length;
            arrangePortraits();
            requestAnimationFrame(() => requestAnimationFrame(() => {
                leaving.style.removeProperty('transition');
                cycling = false;
                schedulePortrait();
            }));
        }, reducedMotion.matches ? 0 : 460);
    }

    portrait.addEventListener('pointerenter', event => {
        if (event.pointerType === 'touch') return;
        hovering = true;
        clearTimeout(timer);
    });
    portrait.addEventListener('pointerleave', () => {
        hovering = false;
        schedulePortrait();
    });
    portrait.addEventListener('pointerdown', event => {
        if (event.pointerType === 'touch') portrait.classList.add('is-touch-active');
    });
    portrait.addEventListener('click', nextPortrait);
    portrait.addEventListener('focus', () => clearTimeout(timer));
    portrait.addEventListener('blur', () => {
        portrait.classList.remove('is-touch-active');
        schedulePortrait();
    });
    document.addEventListener('pointerdown', event => {
        if (!portrait.contains(event.target)) {
            portrait.classList.remove('is-touch-active');
            schedulePortrait();
        }
    });
    document.addEventListener('visibilitychange', schedulePortrait);
    reducedMotion.addEventListener('change', schedulePortrait);

    Promise.all(cards.map(card => card.querySelector('img').decode().catch(() => {}))).then(() => {
        ready = true;
        schedulePortrait();
    });
}
