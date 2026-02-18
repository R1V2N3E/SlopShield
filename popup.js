// ========== PARTICLE BACKGROUND ==========
const canvas = document.getElementById('particleCanvas');
const ctx = canvas.getContext('2d');
let particles = [];

function initCanvas() {
  canvas.width = 380;
  canvas.height = 600;
  particles = [];
  for (let i = 0; i < 40; i++) {
    particles.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      size: Math.random() * 2 + 0.5,
      opacity: Math.random() * 0.3 + 0.05,
      color: Math.random() > 0.5 ? '0,240,255' : '139,92,246'
    });
  }
}

function drawParticles() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  particles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    if (p.x < 0) p.x = canvas.width;
    if (p.x > canvas.width) p.x = 0;
    if (p.y < 0) p.y = canvas.height;
    if (p.y > canvas.height) p.y = 0;

    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${p.color},${p.opacity})`;
    ctx.fill();

    // glow
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * 3, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${p.color},${p.opacity * 0.15})`;
    ctx.fill();
  });

  // Draw lines between close particles
  for (let i = 0; i < particles.length; i++) {
    for (let j = i + 1; j < particles.length; j++) {
      const dx = particles[i].x - particles[j].x;
      const dy = particles[i].y - particles[j].y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 80) {
        ctx.beginPath();
        ctx.moveTo(particles[i].x, particles[i].y);
        ctx.lineTo(particles[j].x, particles[j].y);
        ctx.strokeStyle = `rgba(0,240,255,${0.05 * (1 - dist / 80)})`;
        ctx.lineWidth = 0.5;
        ctx.stroke();
      }
    }
  }

  requestAnimationFrame(drawParticles);
}

initCanvas();
drawParticles();

// ========== TICK MARKS ON RING ==========
function createTickMarks() {
  const tickGroup = document.getElementById('tickMarks');
  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * 360;
    const isMain = i % 5 === 0;
    const tick = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    const r1 = isMain ? 76 : 79;
    const r2 = 82;
    const rad = (angle - 90) * Math.PI / 180;
    tick.setAttribute('x1', 100 + r1 * Math.cos(rad));
    tick.setAttribute('y1', 100 + r1 * Math.sin(rad));
    tick.setAttribute('x2', 100 + r2 * Math.cos(rad));
    tick.setAttribute('y2', 100 + r2 * Math.sin(rad));
    tick.setAttribute('stroke', 'rgba(255,255,255,0.15)');
    tick.setAttribute('stroke-width', isMain ? '1.5' : '0.5');
    tickGroup.appendChild(tick);
  }
}
createTickMarks();

// ========== SCORE ANIMATION ==========
function animateScore(targetScore) {
  const scoreEl = document.getElementById('scoreNumber');
  const arcEl = document.getElementById('scoreArc');
  const pulseEl = document.getElementById('pulseArc');
  const verdictEl = document.getElementById('scoreVerdict');
  const circumference = 2 * Math.PI * 85; // ~534

  let current = 0;
  const duration = 2000;
  const startTime = performance.now();

  // Set gradient based on score
  let gradId;
  if (targetScore <= 30) {
    gradId = 'scoreGradGreen';
    verdictEl.className = 'score-verdict low-slop';
    verdictEl.textContent = 'CLEAN';
  } else if (targetScore <= 60) {
    gradId = 'scoreGradYellow';
    verdictEl.className = 'score-verdict mid-slop';
    verdictEl.textContent = 'SUSPICIOUS';
  } else {
    gradId = 'scoreGradRed';
    verdictEl.className = 'score-verdict high-slop';
    verdictEl.textContent = 'HIGH SLOP';
  }

  arcEl.setAttribute('stroke', `url(#${gradId})`);
  pulseEl.setAttribute('stroke', `url(#${gradId})`);

  function tick(now) {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    // easeOutExpo
    const ease = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
    current = Math.round(ease * targetScore);

    scoreEl.textContent = current + '%';
    const offset = circumference - (circumference * current / 100);
    arcEl.setAttribute('stroke-dashoffset', offset);
    pulseEl.setAttribute('stroke-dashoffset', offset);

    if (progress < 1) {
      requestAnimationFrame(tick);
    }
  }
  requestAnimationFrame(tick);
}

// ========== CATEGORY BAR ANIMATION ==========
function animateCategories(categories) {
  const list = document.getElementById('categoryList');
  list.innerHTML = '';

  const icons = {
    'Predictability': '🎯',
    'Vagueness': '🌫️',
    'Repetition': '🔁',
    'Filler Content': '📝',
    'False Confidence': '⚠️'
  };

  const cssClasses = {
    'Predictability': 'cat-predictability',
    'Vagueness': 'cat-vagueness',
    'Repetition': 'cat-repetition',
    'Filler Content': 'cat-filler',
    'False Confidence': 'cat-confidence'
  };

  categories.forEach((cat, i) => {
    const item = document.createElement('div');
    item.className = `category-item ${cssClasses[cat.name] || ''}`;
    item.innerHTML = `
      <div class="cat-icon">${icons[cat.name] || '📊'}</div>
      <div class="cat-info">
        <div class="cat-name">${cat.name.toUpperCase()}</div>
        <div class="cat-bar-track">
          <div class="cat-bar-fill" id="catBar${i}"></div>
        </div>
      </div>
      <div class="cat-score">${cat.score}%</div>
    `;
    list.appendChild(item);

    // Animate bar fill
    setTimeout(() => {
      document.getElementById(`catBar${i}`).style.width = cat.score + '%';
    }, 300 + i * 150);
  });
}

// ========== FINDINGS ==========
function populateFindings(findings) {
  const list = document.getElementById('findingsList');
  list.innerHTML = '';

  const findingIcons = ['🔴', '🟡', '🟣', '🔵', '🟢'];

  findings.forEach((f, i) => {
    const item = document.createElement('div');
    item.className = 'finding-item';
    item.innerHTML = `
      <span class="finding-icon">${findingIcons[i % findingIcons.length]}</span>
      <span>${f}</span>
    `;
    list.appendChild(item);
  });
}

// ========== FORMULA ANIMATION ==========
function animateFormula(claims, length, density) {
  const claimsEl = document.getElementById('claimsCount');
  const lengthEl = document.getElementById('textLength');
  const resultEl = document.getElementById('densityResult');

  let currentClaims = 0;
  let currentLength = 0;
  const steps = 40;
  let step = 0;

  const interval = setInterval(() => {
    step++;
    const progress = step / steps;
    const ease = 1 - Math.pow(1 - progress, 3);

    currentClaims = Math.round(ease * claims);
    currentLength = Math.round(ease * length);

    claimsEl.textContent = currentClaims;
    lengthEl.textContent = currentLength.toLocaleString();
    resultEl.textContent = (currentLength > 0 ? (currentClaims / currentLength).toFixed(4) : '0.0000');

    if (step >= steps) {
      clearInterval(interval);
      resultEl.textContent = density.toFixed(4);
    }
  }, 30);
}

// ========== PAGE TYPE DETECTION ==========
function detectPageType(url) {
  if (url.includes('wikipedia.org')) return { type: 'wikipedia', label: 'WIKIPEDIA', class: 'wikipedia' };
  if (url.includes('youtube.com') || url.includes('youtu.be')) return { type: 'youtube', label: 'YOUTUBE VIDEO', class: 'youtube' };
  if (url.includes('arxiv.org') || url.includes('scholar.google') || url.includes('doi.org') || url.includes('pubmed') || url.includes('researchgate') || url.includes('semanticscholar')) return { type: 'arxiv', label: 'RESEARCH PAPER', class: 'arxiv' };
  return { type: 'generic', label: 'WEB PAGE', class: 'generic' };
}

// ========== MAIN ANALYSIS FLOW ==========
async function analyze() {
  const scanLine = document.getElementById('scanLine');
  const statusDot = document.getElementById('statusDot');
  const pageTypeEl = document.getElementById('pageType');
  const scoreSection = document.getElementById('scoreSection');

  // Start scanning animation
  scanLine.classList.add('active');
  statusDot.classList.add('analyzing');
  scoreSection.classList.add('analyzing');

  try {
    // Get current tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const pageInfo = detectPageType(tab.url);

    pageTypeEl.innerHTML = `<span class="page-badge ${pageInfo.class}">${pageInfo.label}</span>`;

    // Extract content from page
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: extractPageContent
    });

    const content = results[0]?.result;
    if (!content || !content.text) {
      throw new Error('Could not extract page content');
    }

    // Send to background for AI analysis
    const response = await chrome.runtime.sendMessage({
      type: 'ANALYZE',
      content: content.text,
      pageType: pageInfo.type,
      url: tab.url,
      title: content.title
    });

    // Stop animations
    scanLine.classList.remove('active');
    statusDot.classList.remove('analyzing');
    scoreSection.classList.remove('analyzing');

    if (response.error) {
      throw new Error(response.error);
    }

    // Render results with animations
    animateScore(response.slopScore);
    animateFormula(response.verifiableClaims, response.textLength, response.density);
    animateCategories(response.categories);
    populateFindings(response.findings);

    // Store results for overlay
    chrome.storage.local.set({
      lastResult: response,
      lastTabId: tab.id
    });

  } catch (err) {
    scanLine.classList.remove('active');
    statusDot.classList.add('error');
    statusDot.classList.remove('analyzing');

    document.getElementById('scoreNumber').textContent = '!';
    document.getElementById('scoreVerdict').textContent = 'ERROR';
    document.getElementById('scoreVerdict').className = 'score-verdict high-slop';

    populateFindings([
      `Error: ${err.message}`,
      'Make sure Ollama is running locally',
      'Run: ollama pull qwen2.5:7b',
      'Then: ollama serve'
    ]);
  }
}

// ========== CONTENT EXTRACTION (runs in page) ==========
function extractPageContent() {
  const url = window.location.href;
  let text = '';
  let title = document.title;

  // Wikipedia
  if (url.includes('wikipedia.org')) {
    const content = document.getElementById('mw-content-text');
    if (content) {
      const paragraphs = content.querySelectorAll('p');
      text = Array.from(paragraphs).map(p => p.textContent).join('\n\n');
    }
  }
  // YouTube
  else if (url.includes('youtube.com')) {
    // Grab title, description, and any transcript/comments
    const titleEl = document.querySelector('h1.ytd-watch-metadata yt-formatted-string, h1.ytd-video-primary-info-renderer');
    if (titleEl) title = titleEl.textContent.trim();

    const descEl = document.querySelector('ytd-text-inline-expander, #description-text, ytd-expander #content');
    const desc = descEl ? descEl.textContent.trim() : '';

    // Try to get transcript
    const transcriptSegments = document.querySelectorAll('ytd-transcript-segment-renderer .segment-text');
    let transcript = '';
    if (transcriptSegments.length > 0) {
      transcript = Array.from(transcriptSegments).map(s => s.textContent.trim()).join(' ');
    }

    // Get comments
    const comments = document.querySelectorAll('#content-text');
    const commentText = Array.from(comments).slice(0, 20).map(c => c.textContent.trim()).join('\n');

    text = `Title: ${title}\n\nDescription: ${desc}\n\nTranscript: ${transcript || 'No transcript available'}\n\nTop Comments: ${commentText || 'No comments loaded'}`;
  }
  // Research paper (arXiv, etc.)
  else if (url.includes('arxiv.org')) {
    const abstractEl = document.querySelector('.abstract, #abs-inner, blockquote.abstract');
    const titleEl = document.querySelector('.title, h1.title');
    const contentEl = document.querySelector('.ltx_document, #content-inner, .arxiv-content');

    title = titleEl ? titleEl.textContent.replace('Title:', '').trim() : title;
    const abstract = abstractEl ? abstractEl.textContent.replace('Abstract:', '').trim() : '';
    const body = contentEl ? contentEl.textContent : '';

    text = `Title: ${title}\n\nAbstract: ${abstract}\n\nBody: ${body}`;
  }
  // Generic page
  else {
    const article = document.querySelector('article, [role="main"], main, .post-content, .entry-content');
    if (article) {
      text = article.textContent;
    } else {
      text = document.body.innerText;
    }
  }

  // Trim excessive whitespace
  text = text.replace(/\s+/g, ' ').trim();
  // Limit to ~8000 chars for the model
  if (text.length > 8000) {
    text = text.substring(0, 8000);
  }

  return { text, title };
}

// ========== BUTTON HANDLERS ==========
document.getElementById('btnScan').addEventListener('click', () => {
  // Reset UI
  document.getElementById('scoreNumber').textContent = '--';
  document.getElementById('scoreVerdict').textContent = 'SCANNING';
  document.getElementById('scoreVerdict').className = 'score-verdict';
  document.getElementById('scoreArc').setAttribute('stroke-dashoffset', '534');
  document.getElementById('pulseArc').setAttribute('stroke-dashoffset', '534');
  document.getElementById('statusDot').classList.remove('error');

  analyze();
});

document.getElementById('btnOverlay').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const stored = await chrome.storage.local.get(['lastResult', 'lastTabId']);

  if (stored.lastResult) {
    chrome.tabs.sendMessage(tab.id, {
      type: 'SHOW_OVERLAY',
      data: stored.lastResult
    });
  }
});

// ========== INIT ==========
analyze();
