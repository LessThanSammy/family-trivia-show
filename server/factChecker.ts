import type { Question } from '../shared/types.js';

export interface FactCheckItem {
  questionId: string;
  status: 'verified' | 'heads_up' | 'family_lore';
  reason: string;
  suggestedAnswer?: string;
  suggestedExplanation?: string;
}

export interface FactCheckResult {
  usedGemini: boolean;
  items: FactCheckItem[];
}

export async function factCheckQuestions(questions: Question[]): Promise<FactCheckResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  const familyLoreItems: FactCheckItem[] = [];
  const toCheck: Question[] = [];

  for (const q of questions) {
    if (q.familyInsider) {
      familyLoreItems.push({
        questionId: q.id,
        status: 'family_lore',
        reason: 'Marked as Family Insider trivia — skipped fact-checking.',
      });
    } else {
      toCheck.push(q);
    }
  }

  if (toCheck.length === 0) {
    return { usedGemini: Boolean(apiKey), items: familyLoreItems };
  }

  if (!apiKey) {
    // Graceful local check when GEMINI_API_KEY is not configured yet
    const fallbackItems: FactCheckItem[] = toCheck.map((q) => {
      if (q.options && !q.options.some((o) => o.toLowerCase() === q.correctAnswer.toLowerCase())) {
        return {
          questionId: q.id,
          status: 'heads_up',
          reason: 'Correct answer does not exactly match any of the multiple-choice options.',
          suggestedAnswer: q.options[0],
        };
      }
      if (!q.answerExplanation || q.answerExplanation.length < 10) {
        return {
          questionId: q.id,
          status: 'heads_up',
          reason: 'No answer explanation provided yet (set GEMINI_API_KEY for full AI fact-checking).',
        };
      }
      return {
        questionId: q.id,
        status: 'verified',
        reason: 'Format verified locally. Add GEMINI_API_KEY on the server for live Gemini AI fact-checking.',
      };
    });
    return { usedGemini: false, items: [...familyLoreItems, ...fallbackItems] };
  }

  const prompt = `You are a careful, family-friendly trivia fact-checker.
For each trivia question below, verify BOTH the "correctAnswer" AND the "answerExplanation" (background info/history) for factual accuracy, ambiguity, or outdated details.
Return ONLY a valid JSON array of objects with schema:
[
  {
    "questionId": "q1",
    "status": "verified" | "heads_up",
    "reason": "Brief 1-sentence note",
    "suggestedAnswer": "Optional corrected answer if heads_up",
    "suggestedExplanation": "Optional corrected explanation if heads_up"
  }
]

Questions to check:
${JSON.stringify(
  toCheck.map((q) => ({
    questionId: q.id,
    question: q.question,
    options: q.options,
    correctAnswer: q.correctAnswer,
    answerExplanation: q.answerExplanation,
  })),
  null,
  2
)}`;

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
      signal: AbortSignal.timeout(20000),
    });

    if (!resp.ok) {
      throw new Error(`Gemini HTTP ${resp.status}`);
    }

    const data = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '[]';
    const parsed = JSON.parse(rawText) as FactCheckItem[];
    return {
      usedGemini: true,
      items: [...familyLoreItems, ...parsed],
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gemini request failed';
    return {
      usedGemini: false,
      items: [
        ...familyLoreItems,
        ...toCheck.map((q) => ({
          questionId: q.id,
          status: 'heads_up' as const,
          reason: `Could not reach Gemini (${msg}) — please double-check manually.`,
        })),
      ],
    };
  }
}
