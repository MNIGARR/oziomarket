/**
 * <head>-də səhifə çəkilməmişdən əvvəl işləyir: giriş göstəriləcəksə, çəhrayı pərdə elə ilk kadrdan görünür.
 * Hər vərəqdə (tab) bir dəfə göstərilir. Kod 5 saniyəyə yüklənməsə, səhifə girişsiz açılır. Hədiyyə linkində göstərilmir: orada öz zərfi açılır.
 */
export const introScript = `try{if(!location.pathname.startsWith("/hediyye/")&&!sessionStorage.getItem("giris")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){var d=document.documentElement.dataset;d.intro="wait";setTimeout(function(){if(d.intro==="wait")delete d.intro},5000)}}catch(e){}`;
