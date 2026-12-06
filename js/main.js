import { initSite } from "./site.js";

initSite();

const heroCanvas = document.querySelector("#hero-canvas");
const terrainCanvas = document.querySelector("#terrain-canvas");

function showFallback(canvas) {
  const note = canvas?.parentElement?.querySelector(".webgl-fallback");
  if (note) note.hidden = false;
}

Promise.all([import("./hero.js"), import("./terrain.js")])
  .then(([hero, terrain]) => {
    hero.initHero(heroCanvas);
    terrain.initTerrain(terrainCanvas);
  })
  .catch((error) => {
    console.error(error);
    showFallback(heroCanvas);
    showFallback(terrainCanvas);
  });
