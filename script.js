// Pokémon Jump game

// Grab references to DOM elements
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const menu = document.getElementById('menu');
const gameContainer = document.getElementById('gameContainer');
const scoreDisplay = document.getElementById('score');
const gameMessage = document.getElementById('gameMessage');

// Global game state
let gameState = 'menu'; // 'menu' | 'playing' | 'won' | 'gameover'
let selectedCharacter = null;
let isRunning = false; // Whether the player is holding the left arrow to move forward
let lastFrameTime = 0;
let berryCount = 0;

// Image resources
const images = {};
// Use remote images hosted by PokeAPI to avoid storing assets locally. They will be
// loaded dynamically and scaled in the game.
const characters = {
  bulbasaur: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/1.png',
  charmander: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/4.png',
  squirtle: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/7.png'
};

const obstacleImagePath = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/143.png';
const berryImagePath = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/oran-berry.png';

// Player class
class Player {
  constructor(img) {
    this.img = img;
    // Increase the size of the player so they appear larger on screen
    this.width = 72;
    this.height = 72;
    this.x = 100;
    this.y = groundY - this.height;
    this.vy = 0;
    this.onGround = true;
  }
  jump() {
    if (this.onGround) {
      this.vy = -14;
      this.onGround = false;
    }
  }
  update(delta) {
    // Apply gravity
    this.vy += gravity;
    this.y += this.vy;
    // Floor collision
    if (this.y + this.height >= groundY) {
      this.y = groundY - this.height;
      this.vy = 0;
      this.onGround = true;
    }
    // Prevent player from going above the canvas
    if (this.y < 0) {
      this.y = 0;
      this.vy = 0;
    }
  }
  draw() {
    ctx.drawImage(this.img, this.x, this.y, this.width, this.height);
  }
  getBounds() {
    return { x: this.x, y: this.y, width: this.width, height: this.height };
  }
}

// Obstacle class (Snorlax)
class Obstacle {
  constructor(yPosition) {
    this.img = images.snorlax;
    // Enlarge Snorlax obstacle
    this.width = 120;
    this.height = 80;
    // Spawn just beyond the right edge
    this.x = canvas.width + Math.random() * 200;
    // yPosition is either 'low' or 'high'; set y accordingly
    if (yPosition === 'low') {
      this.y = groundY - this.height;
    } else {
      // High obstacles appear above the player's jump path; adjust height to provide a gap
      // The constant here defines the vertical gap between the bottom of the obstacle and the ground
      this.y = groundY - this.height - 160;
    }
  }
  update(delta) {
    if (isRunning) {
      this.x -= worldSpeed;
    }
  }
  draw() {
    ctx.drawImage(this.img, this.x, this.y, this.width, this.height);
  }
  offScreen() {
    return this.x + this.width < 0;
  }
  getBounds() {
    return { x: this.x, y: this.y, width: this.width, height: this.height };
  }
}

// Berry class
class Berry {
  constructor() {
    this.img = images.berry;
    // Increase berry size for better visibility
    this.width = 40;
    this.height = 40;
    this.x = canvas.width + Math.random() * 200;
    // Place berries either on ground or mid-air
    const type = Math.random() < 0.5 ? 'low' : 'high';
    if (type === 'low') {
      // slightly above ground
      this.y = groundY - this.height - 20;
    } else {
      // mid-air height (higher to require jump)
      this.y = groundY - this.height - 200;
    }
  }
  update(delta) {
    if (isRunning) {
      this.x -= worldSpeed;
    }
  }
  draw() {
    ctx.drawImage(this.img, this.x, this.y, this.width, this.height);
  }
  offScreen() {
    return this.x + this.width < 0;
  }
  getBounds() {
    return { x: this.x, y: this.y, width: this.width, height: this.height };
  }
}

// Game constants
const gravity = 0.6;
const worldSpeed = 3;
const groundY = canvas.height - 40; // ground baseline

let player;
let obstacles = [];
let berries = [];
// Timers for spawning obstacles and berries
let timeSinceObstacle = 0;
let timeSinceBerry = 0;
let nextObstacleInterval = 0;
let nextBerryInterval = 0;

// Helper functions
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function preloadImages() {
  // Load character images
  for (const [name, path] of Object.entries(characters)) {
    images[name] = await loadImage(path);
  }
  // Load obstacle and berry
  images.snorlax = await loadImage(obstacleImagePath);
  images.berry = await loadImage(berryImagePath);
}

function showMenu() {
  gameState = 'menu';
  menu.classList.remove('hidden');
  gameContainer.classList.add('hidden');
  gameMessage.classList.add('hidden');
  // Reset berry count
  berryCount = 0;
  scoreDisplay.textContent = berryCount;
}

function startGame() {
  // Initialize player with selected character
  player = new Player(images[selectedCharacter]);
  obstacles = [];
  berries = [];
  timeSinceObstacle = 0;
  timeSinceBerry = 0;
  // Set initial spawn intervals
  nextObstacleInterval = 1500 + Math.random() * 1500;
  nextBerryInterval = 800 + Math.random() * 800;
  isRunning = false;
  berryCount = 0;
  scoreDisplay.textContent = berryCount;
  gameState = 'playing';
  menu.classList.add('hidden');
  gameContainer.classList.remove('hidden');
  gameMessage.classList.add('hidden');
  lastFrameTime = performance.now();
  requestAnimationFrame(gameLoop);
}

function spawnObstacle() {
  // Randomly choose high or low obstacle; weight more to low obstacles
  const type = Math.random() < 0.5 ? 'low' : 'high';
  obstacles.push(new Obstacle(type));
}

function spawnBerry() {
  berries.push(new Berry());
}

function rectIntersect(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function gameOver() {
  gameState = 'gameover';
  gameMessage.textContent = 'Game Over! Press Enter to restart.';
  gameMessage.classList.remove('hidden');
  // Stop movement
  isRunning = false;
}

function winGame() {
  gameState = 'won';
  gameMessage.textContent = 'Congratulations! You collected all 20 berries!';
  gameMessage.classList.remove('hidden');
  // Stop movement
  isRunning = false;
}

function resetAfterGameOver() {
  // Reset to menu to allow player to choose again (or press same)
  showMenu();
}

function updateGame(delta) {
  // Update spawn timers
  timeSinceObstacle += delta;
  timeSinceBerry += delta;
  if (timeSinceObstacle > nextObstacleInterval) {
    spawnObstacle();
    timeSinceObstacle = 0;
    nextObstacleInterval = 1500 + Math.random() * 1500;
  }
  if (timeSinceBerry > nextBerryInterval) {
    spawnBerry();
    timeSinceBerry = 0;
    nextBerryInterval = 800 + Math.random() * 800;
  }
  // Update entities
  player.update(delta);
  obstacles.forEach((obs) => obs.update(delta));
  berries.forEach((berry) => berry.update(delta));
  // Remove off-screen objects
  obstacles = obstacles.filter((obs) => !obs.offScreen());
  berries = berries.filter((berry) => !berry.offScreen());
  // Collision detection
  const playerBounds = player.getBounds();
  // Check obstacles
  for (const obs of obstacles) {
    if (rectIntersect(playerBounds, obs.getBounds())) {
      gameOver();
      return;
    }
  }
  // Check berries
  for (let i = berries.length - 1; i >= 0; i--) {
    const berry = berries[i];
    if (rectIntersect(playerBounds, berry.getBounds())) {
      berries.splice(i, 1);
      berryCount++;
      scoreDisplay.textContent = berryCount;
      if (berryCount >= 20) {
        winGame();
        return;
      }
    }
  }
}

function drawGame() {
  // Clear canvas
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  // Draw ground line
  ctx.fillStyle = '#76c893';
  ctx.fillRect(0, groundY, canvas.width, canvas.height - groundY);
  // Draw sky background
  ctx.fillStyle = '#cfeffa';
  ctx.fillRect(0, 0, canvas.width, groundY);
  // Draw player
  player.draw();
  // Draw obstacles and berries
  obstacles.forEach((obs) => obs.draw());
  berries.forEach((berry) => berry.draw());
}

function gameLoop(timestamp) {
  if (gameState !== 'playing') return; // stop updating when not playing
  const delta = timestamp - lastFrameTime;
  lastFrameTime = timestamp;
  updateGame(delta);
  drawGame();
  requestAnimationFrame(gameLoop);
}

// Input handling
window.addEventListener('keydown', (e) => {
  if (gameState === 'playing') {
    if (e.code === 'ArrowUp') {
      e.preventDefault();
      player.jump();
    }
    if (e.code === 'ArrowLeft') {
      e.preventDefault();
      // When the left arrow is pressed, start the movement. We keep running until game ends.
      isRunning = true;
    }
  } else if (gameState === 'gameover' || gameState === 'won') {
    if (e.code === 'Enter') {
      // Restart game
      resetAfterGameOver();
    }
  }
});
// We intentionally do not stop the movement on keyup to allow continuous running.

// Character selection
document.querySelectorAll('.character-option').forEach((img) => {
  img.addEventListener('click', () => {
    selectedCharacter = img.dataset.character;
    startGame();
  });
});

// Start by preloading images, then show menu
preloadImages().then(() => {
  showMenu();
});