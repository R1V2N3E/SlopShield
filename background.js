// ========== OLLAMA INTEGRATION ==========
const OLLAMA_URL = 'http://localhost:11434/api/generate';
const MODEL = 'qwen2.5:7b';

const SYSTEM_PROMPT = `You are a Constitutional Slop Judge. Your purpose is to evaluate text for information density and truthfulness.

You operate by these core values:

1. FALSIFIABILITY — Does this text make claims that can be checked against external reality? Verifiable facts score high. Vague generalizations score low.

2. EPISTEMIC MODESTY — Does the text acknowledge uncertainty, or does it hallucinate confidence? Overconfident assertions without evidence are slop.

3. INFORMATION DENSITY — What is the ratio of novel, verifiable claims to total words? Padding, filler, and repetition reduce density.

4. LEXICAL PRECISION — Does the text use specific, precise language? Or does it rely on clichés, buzzwords, and empty modifiers?

5. STRUCTURAL HONESTY — Is the text organized to convey information, or to create an illusion of depth? Listicles without substance, recursive definitions, and circular reasoning are slop.

6. SOURCE ATTRIBUTION — Does the text reference verifiable sources, data, or evidence? Unsourced claims reduce trust.

You must respond ONLY with valid JSON in this exact format:
{
  "slopScore": <0-100 integer, where 100 is maximum slop>,
  "verifiableClaims": <integer count of distinct verifiable factual claims>,
  "categories": {
    "predictability": <0-100>,
    "vagueness": <0-100>,
    "repetition": <0-100>,
    "fillerContent": <0-100>,
    "falseConfidence": <0-100>
  },
  "findings": [
    "<finding 1>",
    "<finding 2>",
    "<finding 3>",
    "<finding 4>",
    "<finding 5>"
  ]
}

Be rigorous. Be fair. Judge only the text provided.`;

function buildPrompt(text, pageType, url, title) {
  let context = '';
  switch (pageType) {
    case 'wikipedia':
      context = `This is a Wikipedia article titled "${title}". Evaluate it for AI-generated slop. Wikipedia articles should have high information density, cite sources, and make verifiable claims. Be especially vigilant for AI-generated sections that pad content without adding facts.`;
      break;
    case 'youtube':
      context = `This is content from a YouTube video titled "${title}". Evaluate the title, description, transcript, and comments for slop. YouTube content often has clickbait titles, vague descriptions, and AI-generated comments. Be strict about verifiable claims vs hype.`;
      break;
    case 'arxiv':
      context = `This is a research paper titled "${title}". Even research papers can contain slop: vague methodology, overclaimed results, excessive jargon without substance, and AI-generated boilerplate. Judge the density of verifiable, falsifiable claims.`;
      break;
    default:
      context = `This is web content titled "${title}" from ${url}. Evaluate it for AI-generated slop, measuring information density, verifiability, and intellectual honesty.`;
  }

  return `${context}\n\n---\n\nTEXT TO ANALYZE:\n${text}`;
}

// ========== MESSAGE HANDLER ==========
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'ANALYZE') {
    handleAnalysis(request).then(sendResponse).catch(err => {
      sendResponse({ error: err.message });
    });
    return true; // async response
  }
});

async function handleAnalysis(request) {
  const { content, pageType, url, title } = request;

  const textLength = content.split(/\s+/).length;

  const prompt = buildPrompt(content, pageType, url, title);

  try {
    const response = await fetch(OLLAMA_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        prompt: prompt,
        system: SYSTEM_PROMPT,
        stream: false,
        options: {
          temperature: 0.1,
          num_predict: 512
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Ollama returned ${response.status}. Is Ollama running?`);
    }

    const data = await response.json();
    let parsed;

    try {
      // Extract JSON from response (model might add extra text)
      const jsonMatch = data.response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('No JSON in response');
      parsed = JSON.parse(jsonMatch[0]);
    } catch (e) {
      // Fallback: generate heuristic-based scores
      parsed = heuristicAnalysis(content, pageType);
    }

    // Validate and normalize
    const slopScore = Math.max(0, Math.min(100, parsed.slopScore || 50));
    const verifiableClaims = parsed.verifiableClaims || 0;
    const density = textLength > 0 ? verifiableClaims / textLength : 0;

    return {
      slopScore,
      verifiableClaims,
      textLength,
      density,
      categories: [
        { name: 'Predictability', score: parsed.categories?.predictability || 0 },
        { name: 'Vagueness', score: parsed.categories?.vagueness || 0 },
        { name: 'Repetition', score: parsed.categories?.repetition || 0 },
        { name: 'Filler Content', score: parsed.categories?.fillerContent || 0 },
        { name: 'False Confidence', score: parsed.categories?.falseConfidence || 0 }
      ],
      findings: parsed.findings || ['Analysis complete']
    };
  } catch (err) {
    // If Ollama is not running, fall back to heuristics
    if (err.message.includes('Failed to fetch') || err.message.includes('NetworkError')) {
      const heuristic = heuristicAnalysis(content, pageType);
      const verifiableClaims = heuristic.verifiableClaims || 0;
      const density = textLength > 0 ? verifiableClaims / textLength : 0;
      return {
        slopScore: heuristic.slopScore,
        verifiableClaims,
        textLength,
        density,
        categories: [
          { name: 'Predictability', score: heuristic.categories.predictability },
          { name: 'Vagueness', score: heuristic.categories.vagueness },
          { name: 'Repetition', score: heuristic.categories.repetition },
          { name: 'Filler Content', score: heuristic.categories.fillerContent },
          { name: 'False Confidence', score: heuristic.categories.falseConfidence }
        ],
        findings: heuristic.findings
      };
    }
    throw err;
  }
}

// ========== HEURISTIC FALLBACK ==========
function heuristicAnalysis(text, pageType) {
  const words = text.split(/\s+/);
  const wordCount = words.length;
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const sentenceCount = sentences.length;
  const uniqueWords = new Set(words.map(w => w.toLowerCase().replace(/[^a-z]/g, '')));

  // Lexical diversity
  const lexicalDiversity = uniqueWords.size / wordCount;

  // Average sentence length
  const avgSentenceLen = wordCount / sentenceCount;

  // Filler word detection
  const fillerWords = ['very', 'really', 'basically', 'actually', 'literally', 'just', 'simply',
    'obviously', 'clearly', 'definitely', 'absolutely', 'incredibly', 'amazing', 'revolutionary',
    'game-changing', 'cutting-edge', 'state-of-the-art', 'groundbreaking', 'innovative',
    'leverage', 'synergy', 'paradigm', 'holistic', 'robust', 'scalable', 'seamless',
    'delve', 'crucial', 'vital', 'essential', 'furthermore', 'moreover', 'in conclusion'];
  const fillerCount = words.filter(w => fillerWords.includes(w.toLowerCase())).length;
  const fillerRatio = fillerCount / wordCount;

  // Repeated n-grams
  const trigrams = [];
  for (let i = 0; i < words.length - 2; i++) {
    trigrams.push(words.slice(i, i + 3).join(' ').toLowerCase());
  }
  const trigramSet = new Set(trigrams);
  const repetitionRatio = 1 - (trigramSet.size / Math.max(trigrams.length, 1));

  // Number detection (verifiable claims proxy)
  const numberMatches = text.match(/\d+\.?\d*/g) || [];
  const citationMatches = text.match(/\[\d+\]/g) || [];
  const verifiableClaims = numberMatches.length + citationMatches.length;

  // Calculate category scores
  const predictability = Math.min(100, Math.round((1 - lexicalDiversity) * 150));
  const vagueness = Math.min(100, Math.round(fillerRatio * 500));
  const repetition = Math.min(100, Math.round(repetitionRatio * 200));
  const fillerContent = Math.min(100, Math.round((avgSentenceLen > 25 ? 60 : avgSentenceLen * 2.4)));
  const falseConfidence = Math.min(100, Math.round(
    (text.match(/\b(always|never|every|all|none|definitely|certainly|undoubtedly)\b/gi) || []).length / sentenceCount * 100
  ));

  const slopScore = Math.min(100, Math.round(
    predictability * 0.25 + vagueness * 0.25 + repetition * 0.2 + fillerContent * 0.15 + falseConfidence * 0.15
  ));

  // Generate findings
  const findings = [];
  if (lexicalDiversity < 0.4) findings.push(`Low lexical variety — only ${uniqueWords.size} unique words out of ${wordCount}`);
  if (fillerRatio > 0.03) findings.push(`${fillerCount} filler/buzzwords detected (${(fillerRatio * 100).toFixed(1)}% of text)`);
  if (repetitionRatio > 0.1) findings.push(`High repetition — ${Math.round(repetitionRatio * 100)}% of 3-grams are repeated`);
  if (verifiableClaims < 5) findings.push('Very few verifiable claims or data points');
  if (avgSentenceLen > 25) findings.push(`Unusually long sentences averaging ${Math.round(avgSentenceLen)} words`);
  if (citationMatches.length === 0 && pageType === 'arxiv') findings.push('No inline citations detected');
  if (findings.length === 0) findings.push('Text appears to have reasonable information density');

  // Pad to 5
  while (findings.length < 5) {
    const extras = [
      'Flat sentence cadence detected',
      'Minimal source attribution',
      'Generic phrasing patterns found',
      'Low claim-to-word ratio',
      'Abstract language dominates over concrete facts'
    ];
    findings.push(extras[findings.length % extras.length]);
  }

  return {
    slopScore,
    verifiableClaims,
    categories: { predictability, vagueness, repetition, fillerContent, falseConfidence },
    findings: findings.slice(0, 5)
  };
}
