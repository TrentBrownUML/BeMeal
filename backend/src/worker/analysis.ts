import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { mealAnalysisSchema, type MealAnalysis } from '@bemeal/shared';
import { config } from '../lib/config';

const s3 = new S3Client({});
const bedrock = new BedrockRuntimeClient({});

export interface AnalyzeImageInput {
  bucket: string;
  key: string;
}

const ANALYSIS_PROMPT = `You are a meal analyst. Look at the food photo and return ONLY a JSON object.
Do not wrap it in markdown fences and do not add commentary.

The object must match this shape exactly:
{
  "dishName": "short name of the dish",
  "cuisine": "cuisine or null if unknown",
  "mealSlotGuess": "breakfast" | "lunch" | "dinner",
  "caloriesEstimate": integer >= 0 or null if unknown,
  "tags": up to 8 short lowercase tags,
  "suggestion": "one practical suggestion about the meal",
  "confidence": number from 0 to 1
}

Use null when the photo does not give enough information. Never invent dietary or health claims.`;

type ImageFormat = 'jpeg' | 'png' | 'gif' | 'webp';

function imageFormat(key: string): ImageFormat {
  const extension = key.split('.').at(-1)?.toLowerCase();
  if (extension === 'png' || extension === 'gif' || extension === 'webp') return extension;
  return 'jpeg';
}

/** Parse the model's text response, tolerating stray prose or markdown fences. */
export function parseAnalysis(text: string, model: string): MealAnalysis {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) {
    throw new Error(`Model did not return a JSON object: ${text}`);
  }

  const parsed: unknown = JSON.parse(text.slice(start, end + 1));
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error(`Model response was not a JSON object: ${text}`);
  }

  return mealAnalysisSchema.parse({ ...parsed, model });
}

export async function analyzeImage(input: AnalyzeImageInput): Promise<MealAnalysis> {
  const object = await s3.send(new GetObjectCommand({ Bucket: input.bucket, Key: input.key }));
  const bytes = await object.Body?.transformToByteArray();
  if (!bytes) throw new Error(`Empty image body for s3://${input.bucket}/${input.key}`);

  const response = await bedrock.send(
    new ConverseCommand({
      modelId: config.bedrockModelId,
      messages: [
        {
          role: 'user',
          content: [
            { image: { format: imageFormat(input.key), source: { bytes } } },
            { text: ANALYSIS_PROMPT },
          ],
        },
      ],
      inferenceConfig: { maxTokens: 400, temperature: 0 },
    }),
  );

  const text = (response.output?.message?.content ?? [])
    .map((block) => ('text' in block ? block.text : undefined))
    .filter((part): part is string => Boolean(part))
    .join('\n');

  if (!text) {
    throw new Error(`Bedrock returned no text for s3://${input.bucket}/${input.key}`);
  }

  return parseAnalysis(text, config.bedrockModelId);
}
