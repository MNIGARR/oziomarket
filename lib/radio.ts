export type Track = { src: string; title: string };

/**
 * Marketlərdə səslənən mahnılar və reklamlar. Radio siyahını bu ardıcıllıqla çalır, sonda başa qayıdır:
 * reklam hansı mahnıdan sonra gəlməlidirsə, ora yazılır. Fayllar public/radio qovluğundadır:
 * { src: "/radio/mahni-1.mp3", title: "Mahnının adı" }
 */
export const tracks: Track[] = [
  { src: "/radio/kucelere-su-sepmisem.mp3", title: "Küçələrə su səpmişəm" },
  { src: "/radio/jingle-bells.mp3", title: "Jingle Bells" },
];
