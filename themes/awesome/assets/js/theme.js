(() => {
    "use strict";
    const LS_THEME_KEY = "theme";
    const THEMES = {
        LIGHT: "light",
        DARK: "dark",
        AUTO: "auto",
    };

    const body = document.body;
    const config = body.getAttribute("data-theme");

    const getThemeState = () => {
        try {
            const saved = localStorage.getItem(LS_THEME_KEY);
            if (saved === THEMES.LIGHT || saved === THEMES.DARK) return saved;
        } catch {
            // Storage can be blocked by browser privacy settings.
        }

        let state;
        switch (config) {
            case THEMES.DARK:
                state = THEMES.DARK;
                break;
            case THEMES.LIGHT:
                state = THEMES.LIGHT;
                break;
            case THEMES.AUTO:
            default:
                state = window.matchMedia("(prefers-color-scheme: dark)")
                    .matches
                    ? THEMES.DARK
                    : THEMES.LIGHT;
                break;
        }
        return state;
    };

    const initTheme = (state) => {
        if (state === THEMES.DARK) {
            document.documentElement.classList.add(THEMES.DARK);
            document.documentElement.classList.remove(THEMES.LIGHT);
        } else if (state === THEMES.LIGHT) {
            document.documentElement.classList.remove(THEMES.DARK);
            document.documentElement.classList.add(THEMES.LIGHT);
        }
    };

    // init theme ASAP, then do the rest.
    initTheme(getThemeState());
    requestAnimationFrame(() => body.classList.remove("notransition"))
    const toggleTheme = (event) => {
        event.preventDefault();
        const next = document.documentElement.classList.contains(THEMES.DARK)
            ? THEMES.LIGHT
            : THEMES.DARK;
        initTheme(next);
        try {
            localStorage.setItem(LS_THEME_KEY, next);
        } catch {
            // Keep the selected theme for this page even without storage.
        }
    };

    const bindControls = () => {
        // Theme switch
        const lamp = document.getElementById("mode");

        lamp.addEventListener("click", toggleTheme);

        // Blur the content when the menu is open
        const cbox = document.getElementById("menu-trigger");

        cbox?.addEventListener("change", function () {
            const area = document.querySelector(".wrapper");
            if (this.checked) return area.classList.add("blurry");
            area.classList.remove("blurry");
        });
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", bindControls, { once: true });
    } else {
        bindControls();
    }
})();
