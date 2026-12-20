export function containsAny<Field extends string>(
  fields: readonly Field[],
  term: string,
) {
  const match = { contains: term, mode: 'insensitive' as const };
  return fields.map(
    (field) => ({ [field]: match }) as Partial<Record<Field, typeof match>>,
  );
}

export function phraseFilter<Field extends string>(
  fields: readonly Field[],
  search?: string,
) {
  const phrase = search?.trim();
  return phrase ? { OR: containsAny(fields, phrase) } : {};
}

export function allWordsFilter<Field extends string>(
  fields: readonly Field[],
  search?: string,
) {
  const words = search
    ?.trim()
    .split(' ')
    .map((word) => word.trim())
    .filter(Boolean);
  return words?.length
    ? { AND: words.map((word) => ({ OR: containsAny(fields, word) })) }
    : {};
}
