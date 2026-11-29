import type { Question } from '../shared/types.js';

export interface FactCheckItem {
  questionId: string;
  status: 'verified' | 'heads_up' | 'family_lore';
  reason: string;
  suggestedQuestion?: string;
  suggestedOptions?: string[];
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
For each trivia question below, verify the question wording, options, "correctAnswer", AND "answerExplanation" (background info/history) for factual accuracy, ambiguity, or outdated details.
If status is "heads_up" (inaccurate, misleading, or ambiguous), provide a corrected, fun, family-friendly alternative example (suggestedQuestion, suggestedOptions if multiple choice, suggestedAnswer, and suggestedExplanation).
Return ONLY a valid JSON array of objects with schema:
[
  {
    "questionId": "q1",
    "status": "verified" | "heads_up",
    "reason": "Brief 1-sentence note",
    "suggestedQuestion": "Optional improved/corrected question wording if heads_up",
    "suggestedOptions": ["Optional", "4", "corrected", "options"],
    "suggestedAnswer": "Optional corrected answer if heads_up",
    "suggestedExplanation": "Optional corrected explanation if heads_up"
  }
]

Questions to check:
${JSON.stringify(
  toCheck.map((q) => ({
    questionId: q.id,
    type: q.type,
    question: q.question,
    options: q.options,
    correctAnswer: q.correctAnswer,
    answerExplanation: q.answerExplanation,
  })),
  null,
  2
)}`;

  const candidateModels = [
    process.env.GEMINI_MODEL?.trim(),
    'gemini-3.5-flash-lite',
    'gemini-3.6-flash',
    'gemini-3.8-flash',
    'gemini-2.5-flash-lite',
  ].filter((m, idx, arr): m is string => Boolean(m) && arr.indexOf(m) === idx);

  try {
    let lastError = 'Gemini request failed';

    for (const model of candidateModels) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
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
        let detail = `Gemini HTTP ${resp.status}`;
        try {
          const errBody = (await resp.json()) as { error?: { message?: string } };
          if (errBody?.error?.message) {
            detail = `Gemini HTTP ${resp.status} (${model}): ${errBody.error.message}`;
          }
        } catch {}
        lastError = detail;
        // On 404 (model unavailable for this key), fall back to the next Flash model
        if (resp.status === 404) continue;
        throw new Error(detail);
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
    }

    throw new Error(lastError);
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
