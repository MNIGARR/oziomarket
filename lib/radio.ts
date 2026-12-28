export type Track = { src: string; title: string };

/**
 * Marketlərdə səslənən mahnılar və reklamlar. Radio siyahını bu ardıcıllıqla çalır, sonda başa qayıdır:
 * reklam hansı mahnıdan sonra gəlməlidirsə, ora yazılır. Fayllar public/radio qovluğundadır:
 * { src: "/radio/mahni-1.mp3", title: "Mahnının adı" }
 */
export const tracks: Track[] = [];
