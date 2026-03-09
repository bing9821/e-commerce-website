class MySlider extends HTMLElement {
    async connectedCallback() {
        try {
            // If server-side (HBS) already rendered slider markup inside <my-slider>, use it.
            if (this.innerHTML && this.innerHTML.trim().length > 0) {
                this.initSlider();
                return;
            }

            // Fallback: fetch a static slider fragment from public root (use absolute path)
            const src = this.getAttribute('data-src') || '/slider.html';
            const res = await fetch(src);
            if (!res.ok) throw new Error(`Failed to fetch slider: ${res.status} ${res.statusText}`);
            const html = await res.text();
            this.innerHTML = html;

            this.initSlider();
        } catch (error) {
            console.error('Slider load error:', error);
            if (!this.innerHTML || !this.innerHTML.trim()) {
                this.innerHTML = '<!-- slider failed to load -->';
            } else {
                // try initialize if markup exists despite fetch error
                this.initSlider();
            }
        }
    }

    initSlider() {
        // clear previous interval if any
        if (this._auto) {
            clearInterval(this._auto);
            this._auto = null;
        }

        const radios = Array.from(this.querySelectorAll('input[type="radio"]'));
        if (!radios.length) return;

        let i = radios.findIndex(r => r.checked);
        if (i < 0) i = 0;
        const intervalMs = 4000;

        const advance = () => {
            i = (i + 1) % radios.length;
            radios[i].checked = true;
        };

        this._auto = setInterval(advance, intervalMs);

        const sliderEl = this.querySelector('.slider');
        if (!sliderEl) return;

        // pause on hover/focus for accessibility
        const pause = () => { if (this._auto) { clearInterval(this._auto); this._auto = null; } };
        const resume = () => { if (!this._auto) this._auto = setInterval(advance, intervalMs); };

        sliderEl.addEventListener('mouseenter', pause);
        sliderEl.addEventListener('mouseleave', resume);

        // also pause when any interactive control receives focus (keyboard users)
        this.querySelectorAll('input, button, a').forEach(el => {
            el.addEventListener('focus', pause);
            el.addEventListener('blur', () => { setTimeout(resume, 100); });
        });

        // keep reference to listeners so we could remove them in disconnectedCallback if needed
        this._listeners = { pause, resume };
    }

    disconnectedCallback() {
        if (this._auto) {
            clearInterval(this._auto);
            this._auto = null;
        }
        // no heavy cleanup needed; listeners bound to elements will be GC'd with element removal
    }
}

customElements.define('my-slider', MySlider);