'use strict';
const { t } = require('./localization');

const sections = {
  projectStructure: () => t('프로젝트 구조'),
  entryPoints: () => t('진입점'),
  execution: () => t('실행 방법'),
  requirements: () => t('실행 환경'),
  mainCommands: () => t('주요 명령'),
  notes: () => t('참고'),
};
const outcomes = {
  no_changes: () => t('변경 제안 없음'),
  blocked: () => t('모델이 진행 불가로 보고함'),
  completed: () => t('모델이 완료로 보고함'),
};

function fence(value) {
  const text = JSON.stringify(value, null, 2);
  const marker = '`'.repeat(Math.max(3, ...[...text.matchAll(/`+/g)].map((match) => match[0].length + 1)));
  return `${marker}json\n${text}\n${marker}`;
}

function code(text) {
  const marker = '`'.repeat(Math.max(1, ...[...text.matchAll(/`+/g)].map((match) => match[0].length + 1)));
  return `${marker} ${text} ${marker}`;
}

function section(value) {
  if (typeof value === 'string') return value;
  if (!Array.isArray(value)) return fence(value);
  return value
    .map((item) => {
      if (typeof item === 'string') return '- ' + item.replace(/\r?\n/g, '\n  ');
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const path = item.path ?? item.file;
        if (
          typeof path === 'string' &&
          !/[\r\n]/.test(path) &&
          typeof item.role === 'string' &&
          Object.keys(item).every((key) => ['path', 'file', 'role'].includes(key)) &&
          !(Object.hasOwn(item, 'path') && Object.hasOwn(item, 'file'))
        )
          return `- ${code(path)} — ${item.role.replace(/\r?\n/g, '\n  ')}`;
      }
      return fence(item);
    })
    .join('\n\n');
}

// Presentation only: never interpret answer fields as file/tool actions. Keep the
// original stored message and any explicitly requested JSON/code block unchanged.
function formatAnswer(text, request = '') {
  if (
    typeof text !== 'string' ||
    text.length > 1024 * 1024 ||
    (typeof request === 'string' && /(?<![\w.])jsonl?(?![\w.])/i.test(request))
  )
    return text;
  const trimmed = text.trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return text;
  let answer;
  try {
    answer = JSON.parse(trimmed);
  } catch {
    return text;
  }
  if (
    !answer ||
    typeof answer.summary !== 'string' ||
    !answer.summary.trim() ||
    typeof answer.outcome !== 'string' ||
    !Object.hasOwn(outcomes, answer.outcome) ||
    ['requestId', 'kind', 'files', 'calls', 'toolCalls'].some((key) => Object.hasOwn(answer, key))
  )
    return text;
  try {
    const parts = [answer.summary, `**${t('응답 상태')}:** ${outcomes[answer.outcome]()}`];
    const extra = {};
    for (const [key, value] of Object.entries(answer)) {
      if (['summary', 'outcome'].includes(key)) continue;
      if (Object.hasOwn(sections, key)) parts.push(`## ${sections[key]()}\n\n${section(value)}`);
      else Object.defineProperty(extra, key, { value, enumerable: true });
    }
    if (Object.keys(extra).length) parts.push(`## ${t('추가 정보')}\n\n${fence(extra)}`);
    return parts.join('\n\n');
  } catch {
    return text;
  }
}

module.exports = { formatAnswer };
