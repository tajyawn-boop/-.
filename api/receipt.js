// Vercel serverless function: reads a receipt photo with Claude.
// The API key stays on the server (Vercel environment variable ANTHROPIC_API_KEY),
// so it never appears in the web page.

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'POST only' });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'ANTHROPIC_API_KEY is not set in Vercel' });
  }

  const { image, mediaType } = req.body || {};
  if (!image || !mediaType) {
    return res.status(400).json({ error: 'image and mediaType are required' });
  }
  // Limit uploads to about 5 MB so the key cannot be used for huge requests.
  if (image.length > 7_000_000) {
    return res.status(413).json({ error: '사진이 너무 커요' });
  }

  const prompt =
    '이 영수증 사진을 읽어 주세요. 아래 JSON 형식으로만 답하고, 다른 글은 쓰지 마세요.\n' +
    '{"store": "가게 이름", "date": "YYYY.MM.DD", "items": [{"name": "품목", "price": 숫자}], "total": 숫자}\n' +
    '가격은 쉼표 없는 숫자(원)로 쓰고, 읽을 수 없는 값은 null로 쓰세요.';

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: 'claude-haiku-5-5',
        max_tokens: 1024,
        messages: [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mediaType, data: image } },
            { type: 'text', text: prompt }
          ]
        }]
      })
    });

    const data = await r.json();
    if (!r.ok) {
      return res.status(502).json({ error: data?.error?.message || 'Claude API error' });
    }

    const text = (data.content || []).map(b => b.text || '').join('');
    const json = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
    return res.status(200).json(JSON.parse(json));
  } catch (e) {
    return res.status(500).json({ error: '영수증을 읽지 못했어요' });
  }
}
