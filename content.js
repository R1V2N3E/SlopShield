// ========== SLOP SHIELD CONTENT OVERLAY ==========

let overlayVisible = false;
let overlayEl = null;
let badgeEl = null;

// Listen for overlay toggle
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'SHOW_OVERLAY') {
    if (overlayVisible) {
      removeOverlay();
    } else {
      showOverlay(msg.data);
    }
  }
});

function showOverlay(data) {
  removeOverlay(); // clean up first

  overlayVisible = true;

  // === Floating Badge ===
  badgeEl = document.createElement('div');
  badgeEl.id = 'slop-shield-badge';

  const scoreColor = data.slopScore <= 30 ? '#00ff88' : data.slopScore <= 60 ? '#ffaa00' : '#ff4444';
  const verdict = data.slopScore <= 30 ? 'CLEAN' : data.slopScore <= 60 ? 'SUSPICIOUS' : 'HIGH SLOP';

  badgeEl.innerHTML = `
    <div class="ssb-inner">
      <div class="ssb-ring">
        <svg viewBox="0 0 80 80">
          <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="4"/>
          <circle cx="40" cy="40" r="34" fill="none" stroke="${scoreColor}" stroke-width="4"
                  stroke-dasharray="${2 * Math.PI * 34}"
                  stroke-dashoffset="${2 * Math.PI * 34 * (1 - data.slopScore / 100)}"
                  stroke-linecap="round" transform="rotate(-90 40 40)"
                  style="filter: drop-shadow(0 0 6px ${scoreColor})"/>
        </svg>
        <div class="ssb-score" style="color:${scoreColor}">${data.slopScore}%</div>
      </div>
      <div class="ssb-info">
        <div class="ssb-title">SLOP SHIELD</div>
        <div class="ssb-verdict" style="color:${scoreColor}">${verdict}</div>
        <div class="ssb-density">Density: ${data.density.toFixed(4)}</div>
      </div>
      <button class="ssb-close" id="ssb-close-btn">&times;</button>
    </div>
    <div class="ssb-categories">
      ${data.categories.map(cat => {
        const catColor = cat.score <= 30 ? '#00ff88' : cat.score <= 60 ? '#ffaa00' : '#ff4444';
        return `
          <div class="ssb-cat">
            <span class="ssb-cat-name">${cat.name}</span>
            <div class="ssb-cat-bar">
              <div class="ssb-cat-fill" style="width:${cat.score}%; background:${catColor}"></div>
            </div>
            <span class="ssb-cat-val" style="color:${catColor}">${cat.score}%</span>
          </div>
        `;
      }).join('')}
    </div>
    <div class="ssb-findings">
      ${data.findings.map((f, i) => {
        const colors = ['#ff4444', '#ffaa00', '#8b5cf6', '#00f0ff', '#00ff88'];
        return `<div class="ssb-finding" style="border-left-color:${colors[i % 5]}">${f}</div>`;
      }).join('')}
    </div>
  `;

  document.body.appendChild(badgeEl);

  // Animate in
  requestAnimationFrame(() => {
    badgeEl.classList.add('ssb-visible');
  });

  // Close button
  document.getElementById('ssb-close-btn').addEventListener('click', removeOverlay);

  // === Highlight slop-heavy paragraphs ===
  highlightSlopParagraphs(data.slopScore);
}

function highlightSlopParagraphs(slopScore) {
  if (slopScore < 20) return; // don't highlight clean pages

  const paragraphs = document.querySelectorAll('p');
  const intensity = Math.min(slopScore / 100, 0.8);

  paragraphs.forEach((p, i) => {
    const text = p.textContent;
    if (text.length < 50) return; // skip tiny paragraphs

    // Simple heuristic per paragraph
    const words = text.split(/\s+/);
    const uniqueWords = new Set(words.map(w => w.toLowerCase()));
    const diversity = uniqueWords.size / words.length;

    const fillerWords = ['very', 'really', 'basically', 'actually', 'literally', 'just',
      'simply', 'obviously', 'clearly', 'definitely', 'incredibly', 'amazing',
      'revolutionary', 'innovative', 'delve', 'crucial', 'vital'];
    const fillerCount = words.filter(w => fillerWords.includes(w.toLowerCase())).length;
    const fillerRatio = fillerCount / words.length;

    const paraScore = (1 - diversity) * 50 + fillerRatio * 200;

    if (paraScore > 30) {
      const alpha = Math.min(0.12, paraScore / 400);
      const color = paraScore > 60 ? `rgba(255,0,102,${alpha})` : `rgba(255,170,0,${alpha})`;
      p.style.transition = 'background-color 0.5s ease, box-shadow 0.5s ease';
      p.style.backgroundColor = color;
      p.style.borderRadius = '4px';
      p.style.boxShadow = `inset 3px 0 0 ${paraScore > 60 ? '#ff0066' : '#ffaa00'}`;
      p.dataset.slopHighlight = 'true';
    }
  });
}

function removeOverlay() {
  overlayVisible = false;
  if (badgeEl) {
    badgeEl.classList.remove('ssb-visible');
    setTimeout(() => {
      badgeEl?.remove();
      badgeEl = null;
    }, 300);
  }

  // Remove paragraph highlights
  document.querySelectorAll('[data-slop-highlight]').forEach(el => {
    el.style.backgroundColor = '';
    el.style.boxShadow = '';
    el.removeAttribute('data-slop-highlight');
  });
}
