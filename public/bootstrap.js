function loadScript(src){
  return new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = src; s.defer = true; s.onload = res; s.onerror = () => rej(new Error("Failed to load " + src));
    document.head.appendChild(s);
  });
}
async function loadViewer(){
  await loadScript("./js/babylon.js"); // lourd → lazy
  const mod = await import("./app.js");     // issu de src/fe/app.ts
  if (mod?.start) mod.start();
}
(function(){
  const el = document.getElementById("viewWrap");
  if (!("IntersectionObserver" in window) || !el) { loadViewer(); return; }
  const io = new IntersectionObserver((ents) => {
    if (ents.some(e => e.isIntersecting)) { io.disconnect(); loadViewer(); }
  }, { rootMargin: "200px" });
  io.observe(el);
})();


