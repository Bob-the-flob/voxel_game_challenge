// The entry point is versioned even on hosts that serve these source files directly.
function releaseSignature(doc) {
  const release = doc.querySelector('meta[name="terracraft-release"]')?.content;
  if (!release) return null;
  const scripts = [...doc.querySelectorAll('script[type="module"][src]')].map((tag) => tag.getAttribute('src'));
  const styles = [...doc.querySelectorAll('link[rel="stylesheet"][href]')].map((tag) => tag.getAttribute('href'));
  return scripts.length ? [release, ...scripts, ...styles].join('|') : null;
}

async function refreshStaleDocument() {
  if (import.meta.env?.DEV || !['http:', 'https:'].includes(location.protocol)) return false;
  const current = new URL(location.href);
  const check = new URL('./index.html', document.baseURI);
  // A distinct URL bypasses the cached HTML at static hosts such as GitHub Pages.
  check.searchParams.set('tc-check', Date.now().toString(36));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const response = await fetch(check, { cache: 'no-store', mode: 'same-origin', signal: controller.signal });
    if (!response.ok) return false;
    const next = releaseSignature(new DOMParser().parseFromString(await response.text(), 'text/html'));
    if (!next || next === releaseSignature(document) || current.searchParams.get('tc-release') === next) return false;
    // Retry the same route on the same origin at most once for this release.
    current.searchParams.set('tc-release', next);
    location.replace(current.href);
    return true;
  } catch {
    return false; // A blocked, slow, or offline check must not keep the cached game from starting.
  } finally {
    clearTimeout(timer);
  }
}

async function start() {
  // Don't let a stale game start migrating or saving while we switch releases.
  if (!(await refreshStaleDocument())) await import('./game.js');
}

start().catch((error) => {
  console.error('TerraCraft could not start:', error);
  document.getElementById('hud-hint').textContent = 'TerraCraft could not load. Reload the page to try again.';
});
