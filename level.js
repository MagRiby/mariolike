// Hand-crafted SNES Super Mario World inspired level: "World 1-1: Emerald Hills"
// Tile size = 32px, Level height = 14 tiles (448px, fits 450px canvas cleanly)
//
// Legend:
//   '.' = Air
//   'G' = Grass top ground
//   'D' = Underground dirt
//   '?' = Question block (Coin)
//   'M' = Question block (Super Mushroom!)
//   'B' = Brick block
//   'U' = Used/Hard block (for staircases)
//   '[' / ']' = Warp Pipe Top (2 tiles wide)
//   '{' / '}' = Warp Pipe Body (2 tiles wide)
//   'C' = Floating Coin
//   'g' = Goomba spawn
//   'k' = Koopa Troopa spawn
//   'P' = Player start
//   'F' = Goal Gate (SNES checkered ribbon gate)

window.LEVEL_1_1 = (() => {
  const ROWS = 14;
  const COLS = 118;

  // Initialize empty grid
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill('.'));

  const set = (x, y, ch) => {
    if (x >= 0 && x < COLS && y >= 0 && y < ROWS) grid[y][x] = ch;
  };

  const fillGround = (x1, x2) => {
    for (let x = x1; x <= x2; x++) {
      set(x, 12, 'G');
      set(x, 13, 'D');
    }
  };

  const addPipe = (x, topY) => {
    set(x, topY, '[');
    set(x + 1, topY, ']');
    for (let y = topY + 1; y < 12; y++) {
      set(x, y, '{');
      set(x + 1, y, '}');
    }
  };

  // --- GROUND SECTIONS (with fun pits!) ---
  fillGround(0, 34);     // Opening hills
  // Pit 1: cols 35..36 (2-tile easy jump)
  fillGround(37, 63);    // Pipe & Koopa valley
  // Pit 2: cols 64..66 (3-tile jump with bridge/coins)
  fillGround(67, 84);    // Mid plateau
  // Pit 3: cols 85..86 (2-tile jump before staircase)
  fillGround(87, 117);   // Staircase & Goal Gate!

  // --- PLAYER START ---
  set(3, 11, 'P');

  // --- SECTION 1: Classic Opening ? & Bricks ---
  set(10, 8, '?');
  set(14, 8, 'B');
  set(15, 8, 'M'); // First Super Mushroom!
  set(16, 8, 'B');
  set(17, 8, '?');
  set(18, 8, 'B');
  set(16, 4, '?'); // High bonus coin block
  set(15, 3, 'C');
  set(16, 3, 'C');
  set(17, 3, 'C');

  // First Goomba
  set(16, 11, 'g');
  set(22, 11, 'g');

  // First Warp Pipe
  addPipe(24, 10);

  // Coin arc over pipe 1
  set(23, 8, 'C');
  set(24, 7, 'C');
  set(25, 7, 'C');
  set(26, 8, 'C');

  // Second taller Warp Pipe + Koopa patrolling between pipes
  addPipe(32, 9);
  set(29, 11, 'k');

  // --- SECTION 2: Jump over Pit 1 with floating coins ---
  set(35, 9, 'C');
  set(36, 9, 'C');

  // Brick/Question cluster after Pit 1
  set(41, 8, 'B');
  set(42, 8, '?');
  set(43, 8, 'B');
  set(45, 5, 'B');
  set(46, 5, 'B');
  set(47, 5, '?');
  set(48, 5, 'B');
  set(49, 5, 'B');

  // Coins on top of high platform
  set(46, 4, 'C');
  set(47, 4, 'C');
  set(48, 4, 'C');

  // Enemies in valley
  set(43, 11, 'g');
  set(46, 11, 'g');
  set(52, 11, 'k');

  // Double Warp Pipes (great shell-bowling arena!)
  addPipe(50, 10);
  addPipe(59, 9);
  set(55, 11, 'g');
  set(57, 11, 'g');
  set(54, 7, '?');
  set(55, 7, 'M'); // Second Super Mushroom!
  set(56, 7, '?');

  // --- SECTION 3: Pit 2 with stepping bricks & coin trail ---
  set(64, 9, 'B');
  set(65, 9, '?');
  set(66, 9, 'B');
  set(64, 7, 'C');
  set(65, 6, 'C');
  set(66, 7, 'C');

  // --- SECTION 4: Elevated SNES platform run ---
  set(71, 8, 'B');
  set(72, 8, 'B');
  set(73, 8, '?');
  set(74, 8, 'B');
  set(76, 6, 'C');
  set(77, 6, 'C');
  set(78, 6, 'C');
  set(79, 8, 'B');
  set(80, 8, '?');
  set(81, 8, 'B');

  set(72, 11, 'k');
  set(77, 11, 'g');
  set(81, 11, 'g');

  // --- SECTION 5: Classic Ascending Staircase ---
  for (let step = 0; step < 6; step++) {
    const x = 90 + step;
    for (let h = 0; h <= step; h++) {
      set(x, 11 - h, 'U');
    }
  }
  // Flat top of staircase
  for (let h = 0; h < 6; h++) {
    set(96, 11 - h, 'U');
  }
  // Coins leading off the staircase jump!
  set(98, 5, 'C');
  set(99, 4, 'C');
  set(100, 4, 'C');
  set(101, 5, 'C');

  // --- GOAL GATE (SNES Super Mario World style) ---
  set(105, 11, 'F');

  return {
    name: 'EMERALD HILLS 1-1',
    tileSize: 32,
    rows: ROWS,
    cols: COLS,
    grid
  };
})();
