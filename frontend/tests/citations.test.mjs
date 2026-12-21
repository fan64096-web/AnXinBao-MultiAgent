// Node 24: node --test tests/citations.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeAdditionalInfo, attachInfoToLastAssistantMessage } from '../src/features/advisor/additionalInfo.ts';
import { resolveCitations } from '../src/features/advisor/citations.ts';

const first = { product_id: 2, clause_name: '甲', section_path: ['责任'], content: '条款甲' };
const second = { product_id: 3, clause_name: '乙', section_path: ['释义'], content: '条款乙' };
const mapping = { 'ref-001': first, 'ref-002': second };
const info = normalizeAdditionalInfo(mapping);

test('流式片段拼接完成且来源到达后才可点击', () => {
  const answer = '示例。[ref-001]';
  assert.equal(resolveCitations(answer.slice(0, -1), info).cited.size, 0);
  assert.equal(resolveCitations(answer).cited.size, 0);
  assert.equal(resolveCitations(answer, info).cited.get('ref-001').source.content, first.content);
});

test('按首次出现顺序编号，成组、重复引用和重复事件不产生额外来源', () => {
  const { text, cited } = resolveCitations('【ref-002】[ref-001，ref-002]', [...info, ...info]);
  assert.equal(text, '[ref-002][ref-001][ref-002]');
  assert.deepEqual([...cited.values()].map(x => [x.number, x.source.clause_name]), [[1, '乙'], [2, '甲']]);
});

test('编号冲突只阻止有歧义的跳转', () => {
  const other = normalizeAdditionalInfo({ 'ref-001': second });
  const result = resolveCitations('[ref-001][ref-002]', [...info, ...other]);
  assert.deepEqual([...result.ambiguous], ['ref-001']);
  assert.deepEqual([...result.cited.keys()], ['ref-002']);
});

test('不匹配相似编号、代码和已有链接', () => {
  const answer = '[ref-0010] `[ref-001]` [ref-002](https://example.org)';
  assert.equal(resolveCitations(answer, info).cited.size, 0);
});

test('延迟到达的来源不能跨过用户消息写入上一轮', () => {
  const messages = [{ role: 'assistant' }, { role: 'user' }];
  assert.equal(attachInfoToLastAssistantMessage(messages, info), messages);
  const current = attachInfoToLastAssistantMessage([...messages, { role: 'assistant' }], info);
  assert.deepEqual(current[2].additionalInfo, info);
  assert.equal(current[0].additionalInfo, undefined);
});

test('历史来源映射和自定义事件载荷与直接映射等价', () => {
  assert.deepEqual(normalizeAdditionalInfo({ clause_sources: mapping }), info);
  assert.deepEqual(normalizeAdditionalInfo({ type: 'additional_info', data: mapping }), info);
  assert.deepEqual(normalizeAdditionalInfo(info), info);
});
