// Exiting presentation mode navigates to the plain post URL, so the blog DOM
// is moved freely and never restored in place.

// reveal.js and the notes plugin are loaded at runtime as UMD globals;
// these imports provide types only and are erased by esbuild.
import type RevealType from 'reveal.js';
import type RevealNotesType from 'reveal.js/plugin/notes';

declare const Reveal: typeof RevealType;
declare const RevealNotes: typeof RevealNotesType;

(() => {
  const params = new URLSearchParams(window.location.search);
  if (params.get('presentation') !== 'true') {
    // `code` is layout independent, so 'ㅔ' on a Korean layout also matches.
    // Not bound in presentation mode, where Reveal uses P for "previous".
    document.addEventListener('keydown', (event) => {
      if (event.defaultPrevented || event.isComposing || event.repeat) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const { target } = event;
      if (
        target instanceof Element &&
        target.closest('input, textarea, select, [contenteditable]')
      ) {
        return;
      }
      if (event.code !== 'KeyP' && !['p', 'P', 'ㅔ'].includes(event.key)) {
        return;
      }
      event.preventDefault();
      window.location.href = `${window.location.pathname}?presentation=true`;
    });
    return;
  }

  const start = document.querySelector<HTMLElement>(
    '[data-presentation="start"]',
  );
  const end = document.querySelector<HTMLElement>('[data-presentation="end"]');
  if (!start || !end) return;

  const { title, description, siteTitle, revealBase, css } = start.dataset;
  const exitURL = window.location.pathname;

  const nodes: ChildNode[] = [];
  for (
    let node = start.nextSibling;
    node && node !== end;
    node = node.nextSibling
  ) {
    nodes.push(node);
  }

  const reveal = document.createElement('div');
  reveal.className = 'reveal';
  const slides = document.createElement('div');
  slides.className = 'slides';
  reveal.append(slides);

  const cover = document.createElement('section');
  cover.className = 'presentation-title';
  const coverLines: Array<['h1' | 'p', string | undefined]> = [
    ['h1', title],
    ['p', description],
    ['p', siteTitle],
  ];
  for (const [tag, text] of coverLines) {
    if (!text) continue;
    const element = document.createElement(tag);
    element.textContent = text;
    cover.append(element);
  }
  slides.append(cover);

  let current = document.createElement('section');
  const commit = () => {
    if (current.children.length || current.textContent?.trim()) {
      slides.append(current);
    }
    current = document.createElement('section');
  };
  for (const node of nodes) {
    if (node instanceof HTMLHRElement) {
      commit();
    } else {
      current.append(node);
    }
  }
  commit();

  // Chroma line number anchors (#hl-0-1) conflict with Reveal hash routing.
  for (const anchor of slides.querySelectorAll('.highlight a[href^="#"]')) {
    anchor.replaceWith(...anchor.childNodes);
  }

  const exit = document.createElement('a');
  exit.className = 'presentation-exit';
  exit.href = exitURL;
  exit.textContent = '✕ Exit';
  document.body.append(exit, reveal);

  const robots = document.createElement('meta');
  robots.name = 'robots';
  robots.content = 'noindex,follow';
  const canonical = document.createElement('link');
  canonical.rel = 'canonical';
  canonical.href = window.location.origin + exitURL;
  document.head.append(robots, canonical);

  const loadCSS = (href: string) =>
    new Promise<void>((resolve, reject) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.onload = () => resolve();
      link.onerror = () => reject(new Error(`Failed to load ${href}`));
      document.head.append(link);
    });
  const loadJS = (src: string) =>
    new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.append(script);
    });
  // KaTeX (posts/math.html) renders on DOMContentLoaded; its listener is
  // registered before this deferred script, so it runs before Reveal starts.
  const domReady = new Promise<void>((resolve) => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => resolve(), {
        once: true,
      });
    } else {
      resolve();
    }
  });

  const SLIDE_WIDTH = 1280;
  const SLIDE_HEIGHT = 720;
  // Reveal clips content taller than the canvas, so shrink overflowing slides.
  // Slide styles use em units, so text, tables and code scale together.
  const FIT_MIN_SCALE = 0.7;
  const FIT_STEP = 0.05;
  const fitSlides = () => {
    for (const section of slides.querySelectorAll<HTMLElement>(
      ':scope > section',
    )) {
      // Slides outside the view distance are display: none and measure as 0.
      const { display } = section.style;
      section.style.display = 'block';
      section.style.removeProperty('font-size');
      let scale = 1;
      while (section.scrollHeight > SLIDE_HEIGHT && scale > FIT_MIN_SCALE) {
        scale = Math.max(
          FIT_MIN_SCALE,
          Math.round((scale - FIT_STEP) * 100) / 100,
        );
        section.style.fontSize = `${scale}em`;
      }
      section.style.display = display;
    }
  };

  Promise.all([
    // Stylesheets apply in DOM order: presentation.css must come last.
    loadCSS(`${revealBase}dist/reveal.css`),
    loadCSS(`${revealBase}dist/theme/white.css`),
    loadCSS(css ?? ''),
    loadJS(`${revealBase}dist/reveal.js`).then(() =>
      loadJS(`${revealBase}dist/plugin/notes.js`),
    ),
    domReady,
  ])
    .then(() =>
      Reveal.initialize({
        hash: true,
        controls: true,
        progress: true,
        slideNumber: 'c/t',
        center: true,
        width: SLIDE_WIDTH,
        height: SLIDE_HEIGHT,
        margin: 0.08,
        transition: 'slide',
        plugins: [RevealNotes],
        keyboard: {
          // Esc closes an open overlay or overview first, otherwise exits.
          // closeOverlay() is not on the reveal.js 6 public API, so the
          // overlay is closed through its button.
          27: () => {
            const overlayClose =
              document.querySelector<HTMLElement>('.r-overlay-close');
            if (overlayClose) {
              overlayClose.click();
              return;
            }
            if (Reveal.isOverview()) {
              Reveal.toggleOverview(false);
              return;
            }
            window.location.href = exitURL;
          },
        },
      }),
    )
    .then(() => document.fonts?.ready)
    .then(() => {
      fitSlides();
      Reveal.layout();
    })
    .catch((error: unknown) => {
      console.error(error);
      window.location.replace(exitURL);
    });
})();
