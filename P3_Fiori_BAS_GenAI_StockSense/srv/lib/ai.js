// Generative AI advice for one material (OpenAI-compatible API, default Groq). Fallback = rule text.
"use strict";
const { fallbackAdvice } = require("./rules");
const URL_ = process.env.LLM_URL || "https://api.groq.com/openai/v1/chat/completions";
const MODEL = process.env.LLM_MODEL || "llama-3.3-70b-versatile";

async function advice(material, levels) {
  const key = process.env.GROQ_API_KEY || process.env.LLM_API_KEY;
  if (!key) return "[Rule-based] " + fallbackAdvice(material, levels);
  try {
    const res = await fetch(URL_, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model: MODEL, temperature: 0.2, messages: [
        { role: "system", content: "You are an SAP inventory planner. In max 70 words: assess stock risk, recommend an order quantity (refill to 2 x reorder point), and say which plant to supply first. Use only the given data." },
        { role: "user", content: JSON.stringify({ material, stockPerPlant: levels }) }] })
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return `[GenAI ${MODEL}] ` + (await res.json()).choices[0].message.content.trim();
  } catch (e) {
    return `[Rule-based, LLM unavailable: ${e.message}] ` + fallbackAdvice(material, levels);
  }
}
module.exports = { advice };
