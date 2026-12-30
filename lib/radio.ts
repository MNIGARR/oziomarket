export type Track = { src: string; title: string };

/** Radio ilk dəfə açılanda mahnılardan əvvəl bir dəfə səslənən reklam */
export const opening: Track = { src: "/radio/reklam.mp3", title: "Reklam" };

/**
 * Marketlərdə səslənən mahnılar və reklamlar. Radio siyahını bu ardıcıllıqla çalır, sonda başa qayıdır:
 * reklam hansı mahnıdan sonra təkrarlanmalıdırsa, ora yazılır. Fayllar public/radio qovluğundadır:
 * { src: "/radio/mahni-1.mp3", title: "Mahnının adı" }
 */
export const tracks: Track[] = [
  { src: "/radio/reklam-2.mp3", title: "Reklam" },
  { src: "/radio/kucelere-su-sepmisem.mp3", title: "Küçələrə su səpmişəm" },
  { src: "/radio/jingle-bells.mp3", title: "Jingle Bells" },
];
