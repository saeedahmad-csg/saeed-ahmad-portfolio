const DEFAULT_DOC_ID = '1Ow93H0MaBROZX8OIqOppk6Z1zAVohaefxhWaDnbNynM';
const CACHE_TTL_MS = 5 * 1000;
const GEMINI_MODEL = 'gemini-3.5-flash-lite';

let cachedDoc = { text: '', fetchedAt: 0, docId: '' };

/**
 * Fetches plain text from a publicly viewable Google Doc with a 60s in-memory cache.
 */
async function fetchGoogleDocText(docId) {
  const now = Date.now();
  if (cachedDoc.text && cachedDoc.docId === docId && now - cachedDoc.fetchedAt < CACHE_TTL_MS) {
    return cachedDoc.text;
  }

  const exportUrl = `https://docs.google.com/document/d/${encodeURIComponent(docId)}/export?format=txt`;
  const res = await fetch(exportUrl, {
    headers: { 'User-Agent': 'Portfolio-RAG-Chatbot/1.0' }
  });

  if (!res.ok) {
    throw new Error(`Google Doc fetch failed (${res.status}). Ensure sharing is set to "Anyone with the link can view".`);
  }

  const rawText = (await res.text()).replace(/\r\n/g, '\n').trim();
  if (!rawText) {
    throw new Error('Google Doc is empty.');
  }

  cachedDoc = { text: rawText, fetchedAt: now, docId };
  return rawText;
}

/**
 * Splits the document into logical chunks by blank lines or section headings.
 */
function chunkDocument(text) {
  const blocks = text.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  const chunks = [];
  let current = '';

  for (const block of blocks) {
    const candidate = current ? `${current}\n\n${block}` : block;
    if (candidate.length <= 900) {
      current = candidate;
    } else {
      if (current) chunks.push(current);
      current = block.length <= 900 ? block : block.slice(0, 900);
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function tokenize(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

/**
 * Scores and retrieves top-K relevant chunks from the Google Doc for RAG grounding.
 */
function retrieveRelevantContext(docText, query, topK = 4) {
  if (docText.length <= 6000) {
    return [docText];
  }

  const chunks = chunkDocument(docText);
  const queryTokens = Array.from(new Set(tokenize(query)));
  if (queryTokens.length === 0) {
    return chunks.slice(0, topK);
  }

  const scored = chunks.map((chunk, index) => {
    const lower = chunk.toLowerCase();
    const firstLine = lower.split('\n')[0] || '';
    let score = 0;

    for (const token of queryTokens) {
      if (lower.includes(token)) score += 2;
      if (firstLine.includes(token)) score += 3;
    }

    return { chunk, score, index };
  });

  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  const top = scored.filter((item) => item.score > 0).slice(0, topK);
  return top.length > 0 ? top.map((item) => item.chunk) : chunks.slice(0, topK);
}

/**
 * Calls Google Gemini with strict grounding in the retrieved Google Doc context.
 */
async function generateGroundedReply({ apiKey, message, history, contextChunks }) {
  const systemInstruction = [
    'You are the AI Portfolio Assistant for Saeed Ahmad (an AI Systems, Chatbot & Automation Engineer).',
    'Your job is to answer prospective client FAQs clearly, concisely, and in easy, client-friendly English.',
    '',
    'STRICT RULES:',
    '1. Answer ONLY using the Knowledge Base Context provided below from Saeed\'s Google Doc.',
    '2. Do NOT invent prices, timelines, guarantees, or services that are not explicitly stated in the context.',
    '3. Keep answers short and helpful (2-4 sentences or a brief bullet list).',
    '4. If the answer is NOT in the Knowledge Base Context (or is off-topic), politely say you don\'t have that specific detail here, and invite the visitor to reach out to Saeed directly on WhatsApp (+92 344 8725255) or via the Contact form below.',
    '',
    '--- KNOWLEDGE BASE CONTEXT ---',
    contextChunks.join('\n\n---\n\n')
  ].join('\n');

  const safeHistory = Array.isArray(history)
    ? history
        .slice(-6)
        .filter((item) => item && (item.role === 'user' || item.role === 'assistant') && typeof item.text === 'string')
        .map((item) => ({
          role: item.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: item.text.slice(0, 500) }]
        }))
    : [];

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [
        ...safeHistory,
        { role: 'user', parts: [{ text: message }] }
      ],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 350
      }
    })
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errBody.slice(0, 200)}`);
  }

  const data = await res.json();
  const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!reply) {
    throw new Error('Empty response from Gemini API.');
  }
  return reply;
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Server is missing GEMINI_API_KEY configuration.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }
  }

  const rawMessage = typeof body?.message === 'string' ? body.message.trim() : '';
  if (!rawMessage) {
    return res.status(400).json({ error: 'Message is required.' });
  }

  const message = rawMessage.slice(0, 500);
  const docId = process.env.GOOGLE_DOC_ID || DEFAULT_DOC_ID;

  try {
    const docText = await fetchGoogleDocText(docId);
    const contextChunks = retrieveRelevantContext(docText, message, 4);
    const reply = await generateGroundedReply({
      apiKey,
      message,
      history: body?.history,
      contextChunks
    });

    return res.status(200).json({ reply });
  } catch (err) {
    console.error('[api/chat] Error:', err.message);
    return res.status(502).json({
      error: 'Unable to fetch FAQ knowledge base or generate a reply right now.'
    });
  }
};
