/* =========================================================
   sprites.js — pixel art for the pet
   Each sprite is a 16 x 16 grid of characters.
   Every character is one pixel; the palette below says which
   color it becomes. Special characters:
     E = eye pixel   (closed eyes when blinking)
     M = mouth pixel (flipped upside down when the pet is sad)
   ========================================================= */

const SPRITES = {
  egg: [
    "................",
    "......kkkk......",
    ".....kwwwwk.....",
    "....kwwwwwwk....",
    "...kwwwwgwwwk...",
    "...kwwwgggwwk...",
    "..kwwwwwgwwwwk..",
    "..kwgwwwwwwwwk..",
    "..kgggwwwwwgwk..",
    "..kwgwwwwwgggk..",
    "..kwwwwwwwwgwk..",
    "..kcwwwwwwwwck..",
    "...kcwwwwwwck...",
    "....kcccccck....",
    ".....kkkkkk.....",
    "................"
  ],
  baby: [
    "................",
    "................",
    "................",
    "................",
    "......kkkk......",
    "....kkbbbbkk....",
    "...kbbbbbbbbk...",
    "..kbbbbbbbbbbk..",
    "..kbbEEbbEEbbk..",
    "..kbbEEbbEEbbk..",
    "..kbpbMbbMbpbk..",
    "..kBbbbMMbbbBk..",
    "..kBBbbbbbbBBk..",
    "...kBBBBBBBBk...",
    "....kkkkkkkk....",
    "................"
  ],
  teen: [
    "................",
    "...kk......kk...",
    "...kbk....kbk...",
    "...kbbkkkkbbk...",
    "..kbbbbbbbbbbk..",
    "..kbbbbbbbbbbk..",
    "..kbbEEbbEEbbk..",
    "..kbbEEbbEEbbk..",
    "..kbpbMbbMbpbk..",
    "..kbbbbMMbbbbk..",
    ".kkbbbbbbbbbbkk.",
    ".kbkBbbbbbbBkbk.",
    "..kkBbbbbbbBkk..",
    "...kBBBBBBBBk...",
    "...kBkkkkkkBk...",
    "...kkk....kkk..."
  ],
  adult: [
    "................",
    "..kk........kk..",
    "..kyk......kyk..",
    "..kyykkkkkkyyk..",
    "..kbbbbbbbbbbk..",
    ".kbbbbbbbbbbbbk.",
    ".kbbbEEbbEEbbbk.",
    ".kbbbEEbbEEbbbk.",
    ".kbpbbMbbMbbpbk.",
    "kkbbbbbMMbbbbbkk",
    "kbkbbbbbbbbbbkbk",
    "kbkBbbbbbbbbBkbk",
    ".kkBBbbbbbbBBkk.",
    "..kBBBBBBBBBBk..",
    "..kBBkkkkkkBBk..",
    "..kkk......kkk.."
  ],
  legend: [
    "s....y.yy.y....s",
    ".....yyyyyy.....",
    ".....yryyry.....",
    "..kkkkkkkkkkkk..",
    "..kbbbbbbbbbbk..",
    ".kbbbbbbbbbbbbk.",
    ".kbbbEEbbEEbbbk.",
    ".kbbbEEbbEEbbbk.",
    ".kbpbbMbbMbbpbk.",
    "kkbbbbbMMbbbbbkk",
    "kbkbbbbbbbbbbkbk",
    "kbkBbbbbbbbbBkbk",
    ".kkBBbbbbbbBBkk.",
    "s.kBBBBBBBBBBk.s",
    "..kBBkkkkkkBBk..",
    "..kkk......kkk.."
  ]
};

/* Colors shared by every stage (Sweetie 16 palette) */
const BASE_COLORS = {
  k: "#1a1c2c", // outline
  E: "#1a1c2c", // eyes
  M: "#1a1c2c", // mouth
  w: "#f4f4f4", // white
  c: "#94b0c2", // light gray
  g: "#a7f070", // green spots on the egg
  y: "#ffcd75", // gold
  r: "#b13e53", // red gem
  s: "#73eff7", // sparkle
  p: "#ef7d57"  // cheeks
};

/* Body colors change as the pet evolves */
const BODY_COLORS = {
  egg:    { b: "#f4f4f4", B: "#94b0c2" },
  baby:   { b: "#73eff7", B: "#41a6f6" },
  teen:   { b: "#a7f070", B: "#38b764" },
  adult:  { b: "#ffcd75", B: "#ef7d57" },
  legend: { b: "#41a6f6", B: "#3b5dc9" }
};

/**
 * Draw a pet sprite on a canvas.
 * @param {HTMLCanvasElement} canvas
 * @param {string} stage   egg | baby | teen | adult | legend
 * @param {object} options blink (bool), sad (bool), silhouette (bool)
 */
function drawPet(canvas, stage, options = {}) {
  const grid = SPRITES[stage];
  const ctx = canvas.getContext("2d");
  const size = canvas.width / 16; // pixels per sprite cell
  const colors = { ...BASE_COLORS, ...BODY_COLORS[stage] };

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;

  // Find the mouth rows so a sad face can flip them
  const mouthRows = [];
  grid.forEach((row, y) => { if (row.includes("M")) mouthRows.push(y); });

  grid.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (ch === ".") return;
      let color = colors[ch];

      // Blink: the top row of each eye takes the body color
      if (ch === "E" && options.blink && grid[y + 1] && grid[y + 1][x] === "E") {
        color = colors.b;
      }

      // Sad: draw the mouth upside down
      if (ch === "M" && options.sad && mouthRows.length === 2) {
        const flippedY = y === mouthRows[0] ? mouthRows[1] : mouthRows[0];
        ctx.fillStyle = colors.M;
        ctx.fillRect(x * size, flippedY * size, size, size);
        color = colors.b; // fill the original spot with body color
      }

      if (options.silhouette) color = "#333c57";

      ctx.fillStyle = color;
      ctx.fillRect(x * size, y * size, size, size);
    });
  });

  // Re-draw flipped mouth pixels on top (they may have been covered)
  if (options.sad && !options.silhouette && mouthRows.length === 2) {
    grid.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        if (ch !== "M") return;
        const flippedY = y === mouthRows[0] ? mouthRows[1] : mouthRows[0];
        ctx.fillStyle = colors.M;
        ctx.fillRect(x * size, flippedY * size, size, size);
      });
    });
  }
}
