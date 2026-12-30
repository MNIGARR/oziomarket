/* Ağıllı axtarışın brauzerdə də lazım olan hissəsi */
export const MAX_QUERY = 200;

/** Adi axtarış bir-iki sözlük ad üçündür. Cümlə yazılıbsa, süni intellekt özü işə düşür. */
export const isWish = (query: string) => query.trim().split(/\s+/).length >= 4;
