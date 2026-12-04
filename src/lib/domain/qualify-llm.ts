import { z } from "zod";
import { URGENCIES, WORK_TYPES, type WorkType } from "./types";
import type { QualifyInput } from "./qualify";

const responseSchema = z.object({
  workType: z.enum(WORK_TYPES),
  urgency: z.enum(URGENCIES),
  missing: z.array(z.string().max(80)).max(6),
  summary: z.string().min(3).max(240),
  confidence: z.number().min(0).max(1),
});

export async function qualifyWithOpenAi(input: QualifyInput): Promise<z.infer<typeof responseSchema> & { workType: WorkType }> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY manquante.");
  const base = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const response = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "Tu qualifies une demande de plomberie. Réponds en JSON avec workType (fuite, chauffe_eau, salle_de_bain, chaudiere, wc, colonne, adoucisseur, autre), urgency (urgent, sous_7_jours, planifie), missing (liste courte en français), summary (une phrase), confidence (0 à 1). Ne invente pas de prix.",
        },
        { role: "user", content: JSON.stringify(input) },
      ],
    }),
  });
  if (!response.ok) throw new Error(`Qualification LLM refusée (${response.status}).`);
  const body = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const content = body.choices?.[0]?.message?.content;
  if (!content) throw new Error("Réponse LLM vide.");
  return responseSchema.parse(JSON.parse(content));
}
