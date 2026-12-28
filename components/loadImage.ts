const images = new Map<string, Promise<HTMLImageElement>>();

/** Hər qat bir dəfə yüklənir. Yüklənməyən qat yadda qalmır ki, növbəti seçimdə yenidən yoxlansın. */
export function load(src: string) {
  let img = images.get(src);
  if (!img) {
    img = new Promise<HTMLImageElement>((done, fail) => {
      const el = new Image();
      el.onload = () => done(el);
      el.onerror = () => { images.delete(src); fail(new Error(src)); };
      el.src = src;
    });
    images.set(src, img);
  }
  return img;
}
