/**
 * General UI functionality for the website
 * Handles navigation, animations, and global interactions
 */

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeNavigation();
    initializeScrollAnimations();
    initializeButtonEffects();
});

/**
 * Initialize navigation functionality
 */
function initializeNavigation() {
    const navbar = document.getElementById('navbar');
    if (!navbar) return;

    // Handle scroll effects on navigation
    let lastScrollTop = 0;
    const scrollThreshold = 50;

    function handleScroll() {
        const currentScroll = window.pageYOffset || document.documentElement.scrollTop;
        
        // Add scrolled class when user has scrolled
        if (currentScroll > scrollThreshold) {
            navbar.classList.add('nav-scrolled');
        } else {
            navbar.classList.remove('nav-scrolled');
        }

        lastScrollTop = currentScroll <= 0 ? 0 : currentScroll;
    }

    // Throttle scroll events for performance
    let scrollTimeout;
    window.addEventListener('scroll', function() {
        if (!scrollTimeout) {
            scrollTimeout = setTimeout(function() {
                handleScroll();
                scrollTimeout = null;
            }, 10);
        }
    });

    // Handle smooth scrolling for anchor links
    const anchorLinks = document.querySelectorAll('a[href^="#"]');
    anchorLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            
            const targetId = this.getAttribute('href').substring(1);
            const targetElement = document.getElementById(targetId);
            
            if (targetElement) {
                // Calculate offset for fixed navigation
                const offset = navbar.offsetHeight + 20;
                const targetPosition = targetElement.offsetTop - offset;
                
                window.scrollTo({
                    top: targetPosition,
                    behavior: 'smooth'
                });
            }
        });
    });
}

/**
 * Initialize scroll-triggered animations
 */
function initializeScrollAnimations() {
    // Check if user prefers reduced motion
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    // Set up intersection observer for fade-in animations
    const observerOptions = {
        root: null,
        rootMargin: '0px 0px -100px 0px',
        threshold: 0.1
    };

    const observer = new IntersectionObserver(function(entries) {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
            }
        });
    }, observerOptions);

    // Observe all elements with fade-in class
    const fadeElements = document.querySelectorAll('.fade-in');
    fadeElements.forEach(element => {
        observer.observe(element);
    });

    // Add stagger effect to grid items
    const skillsGrid = document.querySelector('.skills-grid');
    if (skillsGrid) {
        const gridItems = skillsGrid.querySelectorAll('.skill');
        gridItems.forEach((item, index) => {
            item.style.transitionDelay = `${index * 0.1}s`;
        });
    }

    const featuresGrid = document.querySelector('.features');
    if (featuresGrid) {
        const featureItems = featuresGrid.querySelectorAll('.feature');
        featureItems.forEach((item, index) => {
            item.style.transitionDelay = `${index * 0.2}s`;
        });
    }
}

/**
 * Initialize interactive button effects
 */
function initializeButtonEffects() {
    // Add press effect to all neu-interactive elements
    const interactiveElements = document.querySelectorAll('.neu-interactive');
    
    interactiveElements.forEach(element => {
        // Mouse events
        element.addEventListener('mousedown', function() {
            this.classList.add('neu-pressed');
        });

        element.addEventListener('mouseup', function() {
            this.classList.remove('neu-pressed');
        });

        element.addEventListener('mouseleave', function() {
            this.classList.remove('neu-pressed');
        });

        // Touch events for mobile
        element.addEventListener('touchstart', function(e) {
            this.classList.add('neu-pressed');
        });

        element.addEventListener('touchend', function(e) {
            setTimeout(() => {
                this.classList.remove('neu-pressed');
            }, 150);
        });

        element.addEventListener('touchcancel', function(e) {
            this.classList.remove('neu-pressed');
        });

        // Keyboard events
        element.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' || e.key === ' ') {
                this.classList.add('neu-pressed');
            }
        });

        element.addEventListener('keyup', function(e) {
            if (e.key === 'Enter' || e.key === ' ') {
                this.classList.remove('neu-pressed');
            }
        });
    });
}

/**
 * Utility function to check if element is in viewport
 */
function isElementInViewport(element) {
    const rect = element.getBoundingClientRect();
    return (
        rect.top >= 0 &&
        rect.left >= 0 &&
        rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
        rect.right <= (window.innerWidth || document.documentElement.clientWidth)
    );
}

/**
 * Utility function to smoothly scroll to element
 */
function scrollToElement(element, offset = 0) {
    if (!element) return;
    
    const targetPosition = element.offsetTop - offset;
    
    window.scrollTo({
        top: targetPosition,
        behavior: 'smooth'
    });
}

/**
 * Show loading state for any element
 */
function showLoading(element) {
    if (!element) return;
    
    element.classList.add('loading');
    element.style.pointerEvents = 'none';
}

/**
 * Hide loading state for any element
 */
function hideLoading(element) {
    if (!element) return;
    
    element.classList.remove('loading');
    element.style.pointerEvents = '';
}

/**
 * Create and show a toast notification
 */
function showToast(message, type = 'info', duration = 3000) {
    // Create toast element
    const toast = document.createElement('div');
    toast.className = `toast toast-${type} neu-surface`;
    toast.textContent = message;
    
    // Style the toast
    Object.assign(toast.style, {
        position: 'fixed',
        bottom: '20px',
        right: '20px',
        padding: 'var(--spacing-md) var(--spacing-lg)',
        borderRadius: 'var(--radius)',
        color: 'var(--fg)',
        fontSize: 'var(--text-sm)',
        fontWeight: 'var(--font-weight-medium)',
        zIndex: '1000',
        maxWidth: '300px',
        opacity: '0',
        transform: 'translateY(20px)',
        transition: 'all 0.3s ease-out'
    });
    
    // Add type-specific styling
    if (type === 'error') {
        toast.style.borderLeft = '4px solid var(--error)';
    } else if (type === 'success') {
        toast.style.borderLeft = '4px solid var(--success)';
    } else if (type === 'warning') {
        toast.style.borderLeft = '4px solid var(--warning)';
    }
    
    // Add to DOM
    document.body.appendChild(toast);
    
    // Animate in
    requestAnimationFrame(() => {
        toast.style.opacity = '1';
        toast.style.transform = 'translateY(0)';
    });
    
    // Auto dismiss
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(20px)';
        
        setTimeout(() => {
            if (toast.parentNode) {
                document.body.removeChild(toast);
            }
        }, 300);
    }, duration);
    
    return toast;
}

/**
 * Copy text to clipboard with fallback
 */
async function copyToClipboard(text) {
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            showToast('Copied to clipboard!', 'success');
            return true;
        } else {
            // Fallback for older browsers
            const textArea = document.createElement('textarea');
            textArea.value = text;
            textArea.style.position = 'fixed';
            textArea.style.left = '-999999px';
            textArea.style.top = '-999999px';
            document.body.appendChild(textArea);
            textArea.focus();
            textArea.select();
            
            const success = document.execCommand('copy');
            document.body.removeChild(textArea);
            
            if (success) {
                showToast('Copied to clipboard!', 'success');
                return true;
            } else {
                throw new Error('Copy command failed');
            }
        }
    } catch (error) {
        console.error('Copy failed:', error);
        showToast('Failed to copy to clipboard', 'error');
        return false;
    }
}

/**
 * Format time duration in a human-readable way
 */
function formatDuration(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    
    if (minutes > 0) {
        const remainingSeconds = seconds % 60;
        return `${minutes}m ${remainingSeconds}s`;
    } else {
        return `${seconds}s`;
    }
}

/**
 * Debounce function for performance optimization
 */
function debounce(func, wait, immediate = false) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            timeout = null;
            if (!immediate) func(...args);
        };
        const callNow = immediate && !timeout;
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
        if (callNow) func(...args);
    };
}

/**
 * Throttle function for performance optimization
 */
function throttle(func, limit) {
    let inThrottle;
    return function(...args) {
        if (!inThrottle) {
            func.apply(this, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}

/**
 * Handle keyboard navigation improvements
 */
function initializeKeyboardNavigation() {
    // Improve focus visibility
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Tab') {
            document.body.classList.add('keyboard-navigation');
        }
    });

    document.addEventListener('mousedown', function() {
        document.body.classList.remove('keyboard-navigation');
    });
}

// Initialize keyboard navigation
document.addEventListener('DOMContentLoaded', initializeKeyboardNavigation);

// Global error handler for network issues
window.addEventListener('online', function() {
    showToast('Connection restored', 'success');
});

window.addEventListener('offline', function() {
    showToast('Connection lost', 'warning');
});

// Export utility functions for use in other scripts
window.UIUtils = {
    showLoading,
    hideLoading,
    showToast,
    copyToClipboard,
    formatDuration,
    debounce,
    throttle,
    scrollToElement,
    isElementInViewport
};