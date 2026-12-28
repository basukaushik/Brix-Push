// Place a few tiny highlights in the daytime sky.
const scene = document.querySelector(".scene");
for (let i = 0; i < 38; i++) {
  const sparkle = document.createElement("i");
  sparkle.style.left = (i * 61.8 % 100) + "%";
  sparkle.style.top = (i * 37.3 % 80) + "%";
  sparkle.style.animationDelay = -(i % 7) + "s";
  scene.append(sparkle);
}
