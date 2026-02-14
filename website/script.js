/**
 * Безопасный интернет - Landing Page Script
 * Modern interactive features with smooth animations
 */

// ==================== HEADER SCROLL EFFECT ====================
const header = document.getElementById('header');
let lastScroll = 0;

window.addEventListener('scroll', () => {
    const currentScroll = window.pageYOffset;

    if (currentScroll <= 0) {
        header.classList.remove('scrolled');
    } else {
        header.classList.add('scrolled');
    }

    lastScroll = currentScroll;
});

// ==================== MOBILE MENU ====================
const navToggle = document.getElementById('navToggle');
const navMenu = document.getElementById('navMenu');

navToggle?.addEventListener('click', () => {
    navMenu.classList.toggle('active');

    // Animate burger icon
    const spans = navToggle.querySelectorAll('span');
    if (navMenu.classList.contains('active')) {
        spans[0].style.transform = 'rotate(45deg) translateY(10px)';
        spans[1].style.opacity = '0';
        spans[2].style.transform = 'rotate(-45deg) translateY(-10px)';
    } else {
        spans[0].style.transform = '';
        spans[1].style.opacity = '1';
        spans[2].style.transform = '';
    }
});

// Close menu when clicking on links
document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', () => {
        navMenu.classList.remove('active');
        const spans = navToggle?.querySelectorAll('span');
        if (spans) {
            spans[0].style.transform = '';
            spans[1].style.opacity = '1';
            spans[2].style.transform = '';
        }
    });
});

// ==================== SMOOTH SCROLL ====================
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        const href = this.getAttribute('href');

        // Ignore empty hash
        if (href === '#') return;

        e.preventDefault();
        const target = document.querySelector(href);

        if (target) {
            const headerOffset = 80;
            const elementPosition = target.getBoundingClientRect().top;
            const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

            window.scrollTo({
                top: offsetPosition,
                behavior: 'smooth'
            });
        }
    });
});

// ==================== AOS (Animate On Scroll) ====================
class SimpleAOS {
    constructor() {
        this.elements = document.querySelectorAll('[data-aos]');
        this.observer = null;
        this.init();
    }

    init() {
        if (!this.elements.length) return;

        const options = {
            root: null,
            threshold: 0.1,
            rootMargin: '0px 0px -100px 0px'
        };

        this.observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const delay = entry.target.getAttribute('data-aos-delay') || 0;
                    setTimeout(() => {
                        entry.target.classList.add('aos-animate');
                    }, delay);
                }
            });
        }, options);

        this.elements.forEach(element => {
            this.observer.observe(element);
        });
    }
}

// Initialize AOS
const aos = new SimpleAOS();

// ==================== TYPING ANIMATION (AI Chat) ====================
const typingMessage = document.querySelector('.message.typing');
const aiMessage = document.querySelector('.message-ai:not(.typing)');

if (typingMessage && aiMessage) {
    // Show typing indicator for 2 seconds
    setTimeout(() => {
        typingMessage.style.display = 'none';
        aiMessage.style.display = 'flex';
    }, 2000);
}

// ==================== GRADIENT ORBS PARALLAX ====================
const orbs = document.querySelectorAll('.gradient-orb');

window.addEventListener('mousemove', (e) => {
    const mouseX = e.clientX / window.innerWidth;
    const mouseY = e.clientY / window.innerHeight;

    orbs.forEach((orb, index) => {
        const speed = (index + 1) * 20;
        const x = (mouseX - 0.5) * speed;
        const y = (mouseY - 0.5) * speed;

        orb.style.transform = `translate(${x}px, ${y}px)`;
    });
});

// ==================== STATS COUNTER ANIMATION ====================
class Counter {
    constructor(element, target, duration = 2000) {
        this.element = element;
        this.target = target;
        this.duration = duration;
        this.hasAnimated = false;
    }

    animate() {
        if (this.hasAnimated) return;
        this.hasAnimated = true;

        const start = 0;
        const increment = this.target / (this.duration / 16);
        let current = start;

        const timer = setInterval(() => {
            current += increment;
            if (current >= this.target) {
                this.element.textContent = this.formatNumber(this.target);
                clearInterval(timer);
            } else {
                this.element.textContent = this.formatNumber(Math.floor(current));
            }
        }, 16);
    }

    formatNumber(num) {
        const text = this.element.textContent;

        // Preserve percentage
        if (text.includes('%')) {
            return `${num}%`;
        }

        // Preserve K notation
        if (text.includes('K')) {
            return `${(num / 1000).toFixed(1)}K`;
        }

        return num.toString();
    }
}

// Initialize counters
const statNumbers = document.querySelectorAll('.stat-number, .stat-value');
const counters = [];

statNumbers.forEach(element => {
    const text = element.textContent.trim();
    let target = 0;

    if (text.includes('%')) {
        target = parseInt(text);
    } else if (text.includes('K')) {
        target = parseFloat(text) * 1000;
    } else {
        target = parseInt(text);
    }

    if (!isNaN(target)) {
        counters.push(new Counter(element, target));
    }
});

// Trigger counters on scroll
const heroStats = document.querySelector('.hero-stats');
const githubStats = document.querySelector('.github-stats');

const statsObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            counters.forEach(counter => counter.animate());
        }
    });
}, { threshold: 0.5 });

if (heroStats) statsObserver.observe(heroStats);
if (githubStats) statsObserver.observe(githubStats);

// ==================== CURSOR SPOTLIGHT EFFECT ====================
const featureCards = document.querySelectorAll('.feature-card, .profile-card, .project-card');

featureCards.forEach(card => {
    card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        card.style.setProperty('--mouse-x', `${x}px`);
        card.style.setProperty('--mouse-y', `${y}px`);
    });
});

// Add spotlight gradient
const style = document.createElement('style');
style.textContent = `
    .feature-card::before,
    .profile-card::before,
    .project-card::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: radial-gradient(
            600px circle at var(--mouse-x, 50%) var(--mouse-y, 50%),
            rgba(102, 126, 234, 0.06),
            transparent 40%
        );
        border-radius: inherit;
        opacity: 0;
        transition: opacity 0.3s;
        pointer-events: none;
        z-index: 1;
    }

    .feature-card:hover::before,
    .profile-card:hover::before,
    .project-card:hover::before {
        opacity: 1;
    }

    .feature-card > *,
    .profile-card > *,
    .project-card > * {
        position: relative;
        z-index: 2;
    }
`;
document.head.appendChild(style);

// ==================== CODE PREVIEW ANIMATION ====================
const codeContent = document.querySelector('.code-content pre code');

if (codeContent) {
    const originalHTML = codeContent.innerHTML;
    codeContent.innerHTML = '';

    let charIndex = 0;
    const typeSpeed = 20;

    const codeObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting && charIndex === 0) {
                typeCode();
            }
        });
    }, { threshold: 0.5 });

    codeObserver.observe(codeContent);

    function typeCode() {
        if (charIndex < originalHTML.length) {
            // Add character (including HTML tags)
            const char = originalHTML.charAt(charIndex);
            codeContent.innerHTML += char;
            charIndex++;

            // Faster for HTML tags
            const delay = char === '<' || char === '>' ? 5 : typeSpeed;
            setTimeout(typeCode, delay);
        }
    }
}

// ==================== PARTICLES BACKGROUND (Optional) ====================
class ParticlesBackground {
    constructor(container) {
        this.container = container;
        this.canvas = null;
        this.ctx = null;
        this.particles = [];
        this.animationId = null;

        if (container) {
            this.init();
        }
    }

    init() {
        this.canvas = document.createElement('canvas');
        this.canvas.style.position = 'absolute';
        this.canvas.style.top = '0';
        this.canvas.style.left = '0';
        this.canvas.style.width = '100%';
        this.canvas.style.height = '100%';
        this.canvas.style.pointerEvents = 'none';
        this.canvas.style.opacity = '0.3';

        this.container.appendChild(this.canvas);
        this.ctx = this.canvas.getContext('2d');

        this.resize();
        this.createParticles();
        this.animate();

        window.addEventListener('resize', () => this.resize());
    }

    resize() {
        this.canvas.width = this.container.offsetWidth;
        this.canvas.height = this.container.offsetHeight;
    }

    createParticles() {
        const count = Math.floor((this.canvas.width * this.canvas.height) / 15000);

        for (let i = 0; i < count; i++) {
            this.particles.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * this.canvas.height,
                vx: (Math.random() - 0.5) * 0.5,
                vy: (Math.random() - 0.5) * 0.5,
                radius: Math.random() * 2 + 1
            });
        }
    }

    animate() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        this.particles.forEach(particle => {
            particle.x += particle.vx;
            particle.y += particle.vy;

            if (particle.x < 0 || particle.x > this.canvas.width) particle.vx *= -1;
            if (particle.y < 0 || particle.y > this.canvas.height) particle.vy *= -1;

            this.ctx.beginPath();
            this.ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
            this.ctx.fillStyle = 'rgba(102, 126, 234, 0.5)';
            this.ctx.fill();
        });

        this.animationId = requestAnimationFrame(() => this.animate());
    }

    destroy() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
        if (this.canvas) {
            this.canvas.remove();
        }
    }
}

// Initialize particles for hero section (optional, can be CPU intensive)
// Uncomment if you want particles effect
// const heroBackground = document.querySelector('.hero-background');
// if (heroBackground && window.innerWidth > 768) {
//     new ParticlesBackground(heroBackground);
// }

// ==================== SCROLL PROGRESS INDICATOR ====================
const scrollProgress = document.createElement('div');
scrollProgress.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 0%;
    height: 3px;
    background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
    z-index: 9999;
    transition: width 0.1s;
`;
document.body.appendChild(scrollProgress);

window.addEventListener('scroll', () => {
    const windowHeight = window.innerHeight;
    const documentHeight = document.documentElement.scrollHeight - windowHeight;
    const scrolled = window.pageYOffset;
    const progress = (scrolled / documentHeight) * 100;

    scrollProgress.style.width = `${progress}%`;
});

// ==================== LAZY LOADING IMAGES ====================
const images = document.querySelectorAll('img[data-src]');

const imageObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            const img = entry.target;
            img.src = img.dataset.src;
            img.removeAttribute('data-src');
            imageObserver.unobserve(img);
        }
    });
});

images.forEach(img => imageObserver.observe(img));

// ==================== EASTER EGG ====================
let konamiCode = [];
const konamiSequence = [
    'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown',
    'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight',
    'b', 'a'
];

window.addEventListener('keydown', (e) => {
    konamiCode.push(e.key);
    konamiCode = konamiCode.slice(-konamiSequence.length);

    if (konamiCode.join(',') === konamiSequence.join(',')) {
        // Easter egg activated!
        document.body.style.animation = 'rainbow 2s linear infinite';

        const easterEgg = document.createElement('div');
        easterEgg.textContent = '🎉 Секретный код активирован! 🎉';
        easterEgg.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 32px 48px;
            border-radius: 24px;
            font-size: 24px;
            font-weight: 700;
            z-index: 10000;
            box-shadow: 0 16px 48px rgba(0, 0, 0, 0.3);
            animation: bounceIn 0.5s;
        `;

        document.body.appendChild(easterEgg);

        setTimeout(() => {
            easterEgg.remove();
            document.body.style.animation = '';
        }, 3000);

        konamiCode = [];
    }
});

// Add rainbow animation
const rainbowStyle = document.createElement('style');
rainbowStyle.textContent = `
    @keyframes rainbow {
        0% { filter: hue-rotate(0deg); }
        100% { filter: hue-rotate(360deg); }
    }

    @keyframes bounceIn {
        0% {
            transform: translate(-50%, -50%) scale(0);
        }
        50% {
            transform: translate(-50%, -50%) scale(1.1);
        }
        100% {
            transform: translate(-50%, -50%) scale(1);
        }
    }
`;
document.head.appendChild(rainbowStyle);

// ==================== PERFORMANCE MONITORING ====================
if ('performance' in window) {
    window.addEventListener('load', () => {
        setTimeout(() => {
            const perfData = window.performance.timing;
            const pageLoadTime = perfData.loadEventEnd - perfData.navigationStart;

            console.log(`%c⚡ Page loaded in ${pageLoadTime}ms`, 'color: #667eea; font-size: 14px; font-weight: bold;');
            console.log('%c🛡️ Безопасный интернет - Landing Page', 'color: #764ba2; font-size: 16px; font-weight: bold;');
            console.log('%cBuilt with ❤️ for safe browsing', 'color: #6b7280; font-size: 12px;');
        }, 0);
    });
}

console.log('%c🛡️ Безопасный интернет', 'color: #667eea; font-size: 20px; font-weight: bold;');
console.log('%cПосетите GitHub: https://github.com/yourusername/browser-ai-safety-extension', 'color: #764ba2; font-size: 12px;');
