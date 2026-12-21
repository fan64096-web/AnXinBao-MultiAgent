import type { AdditionalInfo, ClauseSource } from '../../shared/model/types';

export interface Citation {
  source: ClauseSource;
  number: number;
}

// IDs are scoped to a single answer. A second tool call can reuse ref-001.
export function resolveCitations(content: string, info: AdditionalInfo[] = []) {
  const sources = new Map<string, ClauseSource>();
  const conflicts = new Set<string>();
  for (const group of info) {
    if (group.type !== 'clause_sources') continue;
    for (const source of group.sources) {
      const id = source.source_id;
      const previous = sources.get(id);
      if (previous && sourceKey(previous) !== sourceKey(source)) conflicts.add(id);
      else sources.set(id, source);
    }
  }

  const cited = new Map<string, Citation>();
  const ambiguous = new Set<string>();
  // Match complete markers only. Do not turn code samples or Markdown links into evidence.
  const pattern = /```[\s\S]*?(?:```|$)|`[^`\n]*`|\[[^\]\n]*\]\([^)]+\)|(?:\[|【)([^\[\]【】\n]+)(?:\]|】)/g;
  const text = content.replace(pattern, (token: string, group?: string) => {
    if (!group) return token;
    const ids = group.split(/[,，、;；]/).map(id => id.trim());
    if (!ids.every(id => sources.has(id) || /^ref-\d+$/.test(id))) return token;
    return ids.map(id => {
      if (conflicts.has(id)) ambiguous.add(id);
      const source = sources.get(id);
      if (!source || conflicts.has(id)) return '[' + id + ']';
      if (!cited.has(id)) cited.set(id, { source, number: cited.size + 1 });
      return '[' + id + ']';
    }).join('');
  });
  return { text, cited, ambiguous };
}

function sourceKey(source: ClauseSource) {
  return JSON.stringify([source.product_id, source.clause_name, source.document_name,
    source.clause_no, source.section_path, source.content]);
}
