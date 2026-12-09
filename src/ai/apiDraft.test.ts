import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { describe, expect, it } from 'vitest';
import { createImportedReportDemo } from '../examples/sampleReport';
import { DraftSchema, emptyDraft } from './draftSchema';
import { estimateCost, reportForPrompt } from './draftPrompt';
import { looksLikeApiKey } from './apiKey';

const { reports } = createImportedReportDemo();

describe('the Claude draft request', () => {
  it('gives Claude the report as numbered lines it can cite', () => {
    const prompt = reportForPrompt(reports);
    expect(prompt).toContain('# Report: ');
    expect(prompt).toMatch(/^\[2\.2\] /m);
  });

  it('estimates the cost before anything is sent', () => {
    const cost = estimateCost(reports);
    expect(cost.inputTokens).toBeGreaterThan(1000);
    expect(cost.low).toBeGreaterThan(0);
    expect(cost.high).toBeGreaterThan(cost.low);
  });

  it('can turn the draft schema into a structured output format', () => {
    const format = zodOutputFormat(DraftSchema);
    expect(format.type).toBe('json_schema');
    expect(DraftSchema.parse(emptyDraft())).toEqual(emptyDraft());
  });

  it('checks the key looks like an Anthropic API key', () => {
    expect(looksLikeApiKey('sk-ant-api03-abcdefghijklmnopqrstuvwxyz')).toBe(true);
    expect(looksLikeApiKey('hello')).toBe(false);
  });
});
