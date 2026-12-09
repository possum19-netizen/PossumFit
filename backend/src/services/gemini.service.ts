import { env } from '../config/env';

export interface TextFoodAnalysis {
  foodName: string;
  portionSize: string;
  estimatedWeightG: number;
  calories: number;
  carbsG: number;
  proteinG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  sodiumMg: number;
  ingredients: string[];
  marginOfError: string;
  assumptions: string[];
  confidenceLevel: 'high' | 'medium' | 'low';
}

export interface ImageFoodAnalysis extends TextFoodAnalysis {
  foodType: string;
  uncertainty: string;
  needsClarification: boolean;
  clarificationQuestion: string | null;
  calorieRange: { min: number; max: number };
}

export interface NutritionAssistantContext {
  profile: Record<string, unknown> | null;
  todaySummary: Record<string, unknown>;
  recent7DaysSummary: Record<string, unknown>;
  monthlySummary: Record<string, unknown>;
  weightTrend: Record<string, unknown>;
}

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

async function callGeminiAPI(
  apiKey: string,
  model: string,
  contents: Array<{ role?: string; parts: Array<Record<string, unknown>> }>,
  options?: { responseMimeType?: string; systemInstruction?: string }
): Promise<string> {
  const requested = model || env.GEMINI_DEFAULT_MODEL;
  const candidates = Array.from(
    new Set([requested, 'gemini-3.5-flash-lite', 'gemini-3.8-flash'])
  );

  const body: Record<string, unknown> = {
    contents,
    generationConfig: {
      temperature: 0.3,
      ...(options?.responseMimeType ? { responseMimeType: options.responseMimeType } : {}),
    },
  };

  if (options?.systemInstruction) {
    body.systemInstruction = {
      parts: [{ text: options.systemInstruction }],
    };
  }

  let lastStatus = 500;
  let lastErrText = '';

  for (const candidateModel of candidates) {
    const url = `${GEMINI_BASE_URL}/${encodeURIComponent(candidateModel)}:generateContent`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(body),
    });

    if (response.ok) {
      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        throw new Error('ไม่ได้รับคำตอบจาก Google Gemini API');
      }
      return text;
    }

    lastStatus = response.status;
    lastErrText = await response.text();
    if (response.status === 401 || response.status === 403) {
      throw new Error('Google Gemini API Key ไม่ถูกต้องหรือไม่มีสิทธิ์ใช้งาน กรุณาตรวจสอบในหน้า Settings');
    }
    if (response.status !== 404) {
      break;
    }
  }

  throw new Error(`Gemini API error (${lastStatus}): ${lastErrText.slice(0, 200)}`);
}

function safeParseJson<T>(raw: string): T {
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  return JSON.parse(match ? match[0] : cleaned) as T;
}

export async function analyzeFoodFromText(
  apiKey: string,
  model: string,
  text: string
): Promise<TextFoodAnalysis> {
  const prompt = `คุณคือนักโภชนาการผู้เชี่ยวชาญ จงวิเคราะห์รายการอาหารต่อไปนี้เป็น JSON:
"${text}"

ส่งกลับเฉพาะ JSON object ตามโครงสร้างนี้เท่านั้น:
{
  "foodName": "ชื่ออาหารภาษาไทย",
  "portionSize": "ขนาดหน่วยบริโภค เช่น 1 จาน",
  "estimatedWeightG": number,
  "calories": number,
  "carbsG": number,
  "proteinG": number,
  "fatG": number,
  "fiberG": number,
  "sugarG": number,
  "sodiumMg": number,
  "ingredients": ["ส่วนประกอบ 1", "ส่วนประกอบ 2"],
  "marginOfError": "เช่น ±15% ขึ้นอยู่กับปริมาณน้ำมันและน้ำตาล",
  "assumptions": ["สมมติฐานที่ 1", "สมมติฐานที่ 2"],
  "confidenceLevel": "high" | "medium" | "low"
}`;

  const raw = await callGeminiAPI(
    apiKey,
    model,
    [{ role: 'user', parts: [{ text: prompt }] }],
    { responseMimeType: 'application/json' }
  );
  return safeParseJson<TextFoodAnalysis>(raw);
}

export async function analyzeFoodFromImage(
  apiKey: string,
  model: string,
  imageBuffer: Buffer,
  mimeType: string,
  note?: string
): Promise<ImageFoodAnalysis> {
  const prompt = `คุณคือนักโภชนาการผู้เชี่ยวชาญ จงวิเคราะห์อาหารจากรูปภาพนี้${
    note ? ` (ข้อมูลเพิ่มเติมจากผู้ใช้: ${note})` : ''
  }
หากไม่แน่ใจปริมาณที่แท้จริง ให้ตั้งค่า needsClarification = true พร้อมคำถาม clarificationQuestion ภาษาไทย และระบุ calorieRange

ส่งกลับเฉพาะ JSON object ตามโครงสร้างนี้เท่านั้น:
{
  "foodType": "ประเภทอาหาร เช่น อาหารจานเดียว / เครื่องดื่ม / ของหวาน",
  "foodName": "ชื่ออาหารภาษาไทย",
  "portionSize": "ขนาด Portion โดยประมาณ",
  "estimatedWeightG": number,
  "calories": number,
  "carbsG": number,
  "proteinG": number,
  "fatG": number,
  "fiberG": number,
  "sugarG": number,
  "sodiumMg": number,
  "ingredients": ["ส่วนประกอบ 1", "ส่วนประกอบ 2"],
  "marginOfError": "ช่วงความคลาดเคลื่อน เช่น ±20%",
  "assumptions": ["สมมติฐานในการประเมิน"],
  "confidenceLevel": "high" | "medium" | "low",
  "uncertainty": "อธิบายความไม่แน่นอนของการวิเคราะห์จากภาพ",
  "needsClarification": boolean,
  "clarificationQuestion": "คำถามเพิ่มเติมถึงผู้ใช้ หรือ null",
  "calorieRange": { "min": number, "max": number }
}`;

  const base64 = imageBuffer.toString('base64');
  const raw = await callGeminiAPI(
    apiKey,
    model,
    [
      {
        role: 'user',
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType,
              data: base64,
            },
          },
        ],
      },
    ],
    { responseMimeType: 'application/json' }
  );
  return safeParseJson<ImageFoodAnalysis>(raw);
}

export async function askNutritionAssistant(
  apiKey: string,
  model: string,
  question: string,
  context: NutritionAssistantContext
): Promise<string> {
  const systemInstruction = `คุณคือ AI Nutrition Assistant ของระบบ PossumFit
กฎสำคัญ:
1. ตอบเป็นภาษาไทยที่สุภาพ เข้าใจง่าย และอิงหลักโภชนาการที่ปลอดภัย
2. ใช้ข้อมูลจริงของผู้ใช้ที่แนบให้ด้านล่างเท่านั้นในการวิเคราะห์ ห้ามสร้างหรือสมมติข้อมูลการกินย้อนหลังหรือน้ำหนักขึ้นมาเองเด็ดขาด หากไม่มีข้อมูลให้แจ้งผู้ใช้ตามตรง
3. ไม่แนะนำการลดแคลอรี่ที่รุนแรงเกินไป
4. ใช้หน่วย kcal, g, kg, cm อย่างชัดเจน`;

  const contextPrompt = `ข้อมูลจริงของผู้ใช้จากระบบ:
${JSON.stringify(context, null, 2)}

คำถามของผู้ใช้: ${question}`;

  return callGeminiAPI(
    apiKey,
    model,
    [{ role: 'user', parts: [{ text: contextPrompt }] }],
    { systemInstruction }
  );
}
