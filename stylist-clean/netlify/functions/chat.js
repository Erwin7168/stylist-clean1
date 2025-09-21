// netlify/functions/chat.js
const fetch = require('node-fetch'); // v2

const DEFAULT_MODEL = process.env.OPENAI_MODEL || 'gpt-5';

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: corsHeaders(), body: '' };
  }
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: corsHeaders(), body: 'Method Not Allowed' };
  }

  try {
    if (!process.env.OPENAI_API_KEY) {
      return json(500, { error: 'Missing OPENAI_API_KEY' });
    }
    const { messages } = JSON.parse(event.body || '{}');
    if (!Array.isArray(messages)) {
      return json(400, { error: 'Missing messages' });
    }

    const systemPrompt = process.env.SYSTEM_PROMPT || null;
    const history = [];
    if (systemPrompt) history.push({ role: 'system', content: systemPrompt });
    for (const m of messages) {
      if (!m.role || !m.content) continue;
      if (m.role === 'system') continue;
      history.push(m);
    }
    const limitedHistory = history.slice(-28);

    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: DEFAULT_MODEL,
        messages: limitedHistory,
        temperature: 0.6
      })
    });

    if (!resp.ok) {
      const err = await resp.text();
      return json(resp.status, { error: err });
    }
    const data = await resp.json();
    const reply = data?.choices?.[0]?.message?.content || '';
    const newHistory = limitedHistory.concat([{ role: 'assistant', content: reply }]);

    return { statusCode: 200, headers: corsHeaders(), body: JSON.stringify({ reply, history: newHistory }) };
  } catch (e) {
    return json(500, { error: e.message });
  }
};

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json'
  };
}
function json(code, obj) {
  return { statusCode: code, headers: corsHeaders(), body: JSON.stringify(obj) };
}
