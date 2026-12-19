import 'dotenv/config';
import express from 'express';

const app = express();
const port = Number(process.env.PORT ?? 8787);

app.use(express.json({ limit: '2mb' }));

function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  return { apiKey, model };
}

function getMendeleyConfig() {
  const clientId = process.env.MENDELEY_CLIENT_ID?.trim();
  const clientSecret = process.env.MENDELEY_CLIENT_SECRET?.trim();
  const redirectUri =
    process.env.MENDELEY_REDIRECT_URI?.trim() || 'http://localhost:5173/oauth/mendeley/callback';
  return { clientId, clientSecret, redirectUri };
}

async function callGemini(systemInstruction, userPrompt) {
  const { apiKey, model } = getGeminiConfig();
  if (!apiKey) {
    const error = new Error('GEMINI_API_KEY is not configured on the API server.');
    error.statusCode = 503;
    throw error;
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    const error = new Error(`Gemini API error (${String(response.status)}): ${text}`);
    error.statusCode = response.status;
    throw error;
  }

  const payload = await response.json();
  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new Error('Gemini API returned an empty response.');
  }
  return { model, parsed: JSON.parse(rawText) };
}

app.get('/api/health', (_req, res) => {
  const { apiKey, model } = getGeminiConfig();
  const { clientId, clientSecret } = getMendeleyConfig();
  res.json({
    ok: true,
    geminiConfigured: Boolean(apiKey),
    geminiModel: model,
    mendeleyConfigured: Boolean(clientId && clientSecret),
  });
});

app.post('/api/ai/synthesize', async (req, res) => {
  try {
    const { prompt, manuscripts = [], citations = [] } = req.body ?? {};
    if (typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: 'Prompt is required.' });
      return;
    }

    const systemInstruction =
      'You are Folio AI, an academic research synthesis assistant. Return strict JSON with keys "answer" (string) and "citedPaperIds" (string array of matching citation ids). Ground every claim in the provided manuscripts and citations.';
    const userPrompt = JSON.stringify({
      prompt: prompt.trim(),
      manuscripts,
      citations,
    });

    const { model, parsed } = await callGemini(systemInstruction, userPrompt);
    res.json({
      answer: typeof parsed.answer === 'string' ? parsed.answer : 'Synthesis complete.',
      citedPaperIds: Array.isArray(parsed.citedPaperIds) ? parsed.citedPaperIds : [],
      model,
    });
  } catch (err) {
    const status = typeof err?.statusCode === 'number' ? err.statusCode : 500;
    const message = err instanceof Error ? err.message : 'Failed to synthesize workspace query.';
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/audit-citation', async (req, res) => {
  try {
    const { instruction, mode = 'chat', sectionTitle = '', citation = null, claimText = '' } = req.body ?? {};
    if (typeof instruction !== 'string' || !instruction.trim()) {
      res.status(400).json({ error: 'Instruction is required.' });
      return;
    }

    const systemInstruction =
      'You are Folio AI, an academic writing and citation-entailment assistant. Return strict JSON with keys "reply" (string), optional "verdict" ("supported" | "partial" | "unsupported"), and optional "suggestedRewrite" (string).';
    const userPrompt = JSON.stringify({
      mode,
      instruction: instruction.trim(),
      sectionTitle,
      claimText,
      citation,
    });

    const { model, parsed } = await callGemini(systemInstruction, userPrompt);
    res.json({
      reply: typeof parsed.reply === 'string' ? parsed.reply : 'Review complete.',
      verdict: parsed.verdict,
      suggestedRewrite: typeof parsed.suggestedRewrite === 'string' ? parsed.suggestedRewrite : undefined,
      model,
    });
  } catch (err) {
    const status = typeof err?.statusCode === 'number' ? err.statusCode : 500;
    const message = err instanceof Error ? err.message : 'Failed to audit citation.';
    res.status(status).json({ error: message });
  }
});

app.get('/api/mendeley/auth-url', (req, res) => {
  const { clientId, redirectUri } = getMendeleyConfig();
  if (!clientId) {
    res.status(503).json({ error: 'MENDELEY_CLIENT_ID is not configured on the API server.' });
    return;
  }
  const state = typeof req.query.state === 'string' && req.query.state ? req.query.state : crypto.randomUUID();
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'all',
    state,
  });
  res.json({
    url: `https://api.mendeley.com/oauth/authorize?${params.toString()}`,
    state,
  });
});

app.post('/api/mendeley/token', async (req, res) => {
  try {
    const { clientId, clientSecret, redirectUri } = getMendeleyConfig();
    if (!clientId || !clientSecret) {
      res.status(503).json({ error: 'Mendeley OAuth credentials are not configured on the API server.' });
      return;
    }

    const { code, refreshToken } = req.body ?? {};
    const body = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
    });
    if (typeof refreshToken === 'string' && refreshToken) {
      body.set('grant_type', 'refresh_token');
      body.set('refresh_token', refreshToken);
    } else if (typeof code === 'string' && code) {
      body.set('grant_type', 'authorization_code');
      body.set('code', code);
    } else {
      res.status(400).json({ error: 'Authorization code or refreshToken is required.' });
      return;
    }

    const tokenResponse = await fetch('https://api.mendeley.com/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!tokenResponse.ok) {
      const text = await tokenResponse.text();
      res.status(tokenResponse.status).json({ error: `Mendeley token exchange failed: ${text}` });
      return;
    }
    const tokenJson = await tokenResponse.json();
    res.json({
      accessToken: tokenJson.access_token,
      refreshToken: tokenJson.refresh_token,
      expiresIn: tokenJson.expires_in,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Mendeley token exchange failed.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/mendeley/documents', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing Mendeley Bearer token.' });
      return;
    }

    const headers = { Authorization: authHeader, Accept: 'application/vnd.mendeley-document.1+json' };
    const [docsResponse, foldersResponse] = await Promise.all([
      fetch('https://api.mendeley.com/documents?view=all&limit=50', { headers }),
      fetch('https://api.mendeley.com/folders', {
        headers: { Authorization: authHeader, Accept: 'application/vnd.mendeley-folder.1+json' },
      }),
    ]);

    if (!docsResponse.ok) {
      const text = await docsResponse.text();
      res.status(docsResponse.status).json({ error: `Mendeley documents fetch failed: ${text}` });
      return;
    }

    const docs = await docsResponse.json();
    const folders = foldersResponse.ok ? await foldersResponse.json() : [];

    const normalizedCitations = Array.isArray(docs)
      ? docs.map((doc) => {
          const authorNames = Array.isArray(doc.authors)
            ? doc.authors.map((a) => [a.first_name, a.last_name].filter(Boolean).join(' ')).join(', ')
            : 'Unknown authors';
          const year = typeof doc.year === 'number' ? doc.year : new Date().getFullYear();
          const venue = typeof doc.source === 'string' && doc.source ? doc.source : 'Mendeley Library';
          const id = typeof doc.id === 'string' ? doc.id : crypto.randomUUID();
          return {
            id,
            title: typeof doc.title === 'string' ? doc.title : 'Untitled Mendeley Document',
            authors: authorNames || 'Unknown authors',
            year,
            venue,
            shortVenue: venue.slice(0, 18),
            publisher: typeof doc.publisher === 'string' && doc.publisher ? doc.publisher : 'Mendeley',
            publicationType: doc.type === 'conference_proceedings' ? 'Conference' : doc.type === 'book' ? 'Book' : 'Journal',
            indexTier: doc.type === 'conference_proceedings' ? 'Conference' : doc.type === 'book' ? 'Book' : 'Q1',
            listName: 'Mendeley Synced',
            issnOrIsbn: doc.identifiers?.issn ?? doc.identifiers?.isbn ?? doc.identifiers?.doi ?? 'N/A',
            mendeleyFolder: 'Mendeley Cloud',
            citedCount: 1,
            lastSynced: 'Just now',
            citedSnippets: doc.abstract
              ? [{ id: `${id}-abs`, sectionLabel: 'Mendeley Abstract', quote: doc.abstract }]
              : [],
            bibtex: `@article{${id.slice(0, 8)}, title={${doc.title ?? 'Untitled'}}, author={${authorNames}}, journal={${venue}}, year={${String(year)}}}`,
          };
        })
      : [];

    res.json({
      citations: normalizedCitations,
      folders: Array.isArray(folders) ? folders : [],
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to sync Mendeley library.';
    res.status(500).json({ error: message });
  }
});

app.listen(port, () => {
  console.log(`Folio API server listening on http://localhost:${String(port)}`);
});
