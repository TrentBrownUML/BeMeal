import { describe, expect, it } from 'vitest';
import { mealAnalysisSchema } from '@bemeal/shared';
import { parseAnalysis } from './analysis';

const analysis = {
  dishName: 'Tacos',
  cuisine: 'Mexican',
  mealSlotGuess: 'lunch',
  caloriesEstimate: 500,
  tags: ['tacos'],
  suggestion: 'Add salsa',
  confidence: 0.9,
};

describe('parseAnalysis', () => {
  it('parses strict JSON and stamps the configured model', () => {
    const result = parseAnalysis(JSON.stringify(analysis), 'amazon.nova-lite-v1:0');

    expect(() => mealAnalysisSchema.parse(result)).not.toThrow();
    expect(result.model).toBe('amazon.nova-lite-v1:0');
  });

  it('tolerates markdown fences around the JSON object', () => {
    const text = `Here you go:\n\`\`\`json\n${JSON.stringify(analysis)}\n\`\`\``;

    expect(parseAnalysis(text, 'amazon.nova-lite-v1:0').dishName).toBe('Tacos');
  });

  it('rejects a response without a JSON object', () => {
    expect(() => parseAnalysis('I cannot tell what this is.', 'amazon.nova-lite-v1:0')).toThrow(
      /did not return a JSON object/,
    );
  });

  it('rejects JSON that does not match the shared analysis contract', () => {
    expect(() => parseAnalysis(JSON.stringify({ dishName: 'Tacos' }), 'model')).toThrow();
  });
});
