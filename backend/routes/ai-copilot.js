const express = require('express');
const router = express.Router();
const db = require('../db');

// Route: POST /api/ai/analyze-context (Cloudflare Workers AI)
router.post('/analyze-context', async (req, res) => {
  const {
    riskLevel,
    reasons,
    pageType,
    userProfile,
    userAction,
    context // url, title, etc.
  } = req.body;

  if (!process.env.CLOUDFLARE_ACCOUNT_ID || !process.env.CLOUDFLARE_API_TOKEN) {
    return res.status(503).json({
      error: 'AI service unavailable',
      fallback: getFallbackResponse(riskLevel, userProfile)
    });
  }

  try {
    const model = process.env.AI_MODEL || '@cf/meta/llama-3.1-8b-instruct';
    const cfUrl = `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${model}`;

    const systemPrompt = constructSystemPrompt(userProfile);
    const userMessage = constructUserMessage({ riskLevel, reasons, pageType, userAction, context });

    const cfResponse = await fetch(cfUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage }
        ],
        max_tokens: 300
      })
    });

    const data = await cfResponse.json();

    if (!data.success || !data.result) {
      throw new Error(data.errors?.[0]?.message || 'Cloudflare AI error');
    }

    const aiResponseText = data.result.response;
    const tokensUsed = data.result.usage?.total_tokens || 0;

    // Log interaction
    db.prepare(`
      INSERT INTO ai_chats (user_id, message, response, tokens_used)
      VALUES (?, ?, ?, ?)
    `).run(req.body.userId || 'anonymous', JSON.stringify(req.body), aiResponseText, tokensUsed);

    let structuredResponse;
    try {
      structuredResponse = JSON.parse(aiResponseText);
    } catch (e) {
      structuredResponse = {
        whatIsHappening: "We detected potential risk.",
        whyIsItRisky: aiResponseText,
        saferOptions: "Proceed with caution."
      };
    }

    res.json({
      success: true,
      data: structuredResponse
    });

  } catch (error) {
    console.error('AI Analysis failed:', error);
    res.status(500).json({
      error: 'AI analysis failed',
      fallback: getFallbackResponse(riskLevel, userProfile)
    });
  }
});

function constructSystemPrompt(profile) {
  const tones = {
    child: "very simple, educational, like a teacher. No complex words.",
    adult: "balanced, professional, concise assistant.",
    senior: "calm, reassuring, slow and detailed explanation."
  };

  return `You are a Context-Aware Safety Co-pilot in a browser.
Your goal is to explain risks to the user and help them make safe decisions.
You are NOT a generic chatbot. You are a safety mechanism.

TARGET AUDIENCE: ${profile.toUpperCase()} profile.
TONE: ${tones[profile] || tones.adult}

CONSTRAINTS:
1. Max 5 sentences total.
2. Use advisory language ("might be risky", "often used in").
3. NEVER say "This is a scam" or "fraud" or "criminal" (no certainty).
4. NEVER say "I am an AI" or "As an AI model".
5. Output MUST be valid JSON with keys: "whatIsHappening", "whyIsItRisky", "saferOptions".

JSON STRUCTURE EXPLANATIONS:
- whatIsHappening: A factual description of the user's current situation.
- whyIsItRisky: The specific reason for the warning, without accusations.
- saferOptions: 1-2 concrete steps the user can take (e.g. "Close tab", "Ask parent").`;
}

function constructUserMessage({ riskLevel, reasons, pageType, userAction, context }) {
  return JSON.stringify({
    riskLevel,
    reasons,
    pageType,
    userAction,
    url: context?.url,
    domain: context?.domain
  });
}

function getFallbackResponse(riskLevel, profile) {
  if (profile === 'child') {
    return {
      whatIsHappening: "This looks unsafe.",
      whyIsItRisky: "It might trick you into doing something bad.",
      saferOptions: "Ask an adult for help."
    };
  }
  return {
    whatIsHappening: "Unusual activity detected.",
    whyIsItRisky: "This site shows signs often used by unsafe actors.",
    saferOptions: "Verify the site identity before proceeding."
  };
}

module.exports = router;
