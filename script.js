const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const CELL = 40; // 15x15 grid = 600px

let gameMode = '2v2';
let currentTurn = 0;
let diceValue = 0;
let canRoll = true;
let players = [];

// مسار البوردة الحقيقي (52 خانة بإحداثيات الشبكة 15x15)
const MAIN_PATH = [
  [6,1],[6,2],[6,3],[6,4],[6,5],
  [5,6],[4,6],[3,6],[2,6],[1,6],[0,6],
  [0,7],[0,8],
  [1,8],[2,8],[3,8],[4,8],[5,8],
  [6,9],[6,10],[6,11],[6,12],[6,13],[6,14],
  [7,14],[8,14],
  [8,13],[8,12],[8,11],[8,10],[8,9],
  [9,8],[10,8],[11,8],[12,8],[13,8],[14,8],
  [14,7],[14,6],
  [13,6],[12,6],[11,6],[10,6],[9,6],
  [8,5],[8,4],[8,3],[8,2],[8,1],[8,0],
  [7,0],[6,0]
];

// مسارات الفوز الداخلية لكل لون
const HOME_PATHS = [
  [[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]],       // أحمر
  [[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]],       // أخضر
  [[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]],   // أصفر
  [[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]]    // أزرق
];

// إحداثيات البيوت الأربعة للقطع
const BASE_SPOTS = [
  [[2,2],[2,3],[3,2],[3,3]],         // أحمر
  [[2,11],[2,12],[3,11],[3,12]],     // أخضر
  [[11,11],[11,12],[12,11],[12,12]], // أصفر
  [[11,2],[11,3],[12,2],[12,3]]      // أزرق
];

// خانات النجوم الآمنة
const SAFE_INDICES = [0, 8, 13, 21, 26, 34, 39, 47];

function startGame(mode) {
  gameMode = mode;
  players = [
    { id: 0, name: 'الأحمر', color: '#ef4444', team: 1, offset: 0, pieces: [-1, -1, -1, -1] },
    { id: 1, name: 'الأخضر', color: '#22c55e', team: mode === '2v2' ? 1 : 2, offset: 13, pieces: [-1, -1, -1, -1] },
    { id: 2, name: 'الأصفر', color: '#eab308', team: mode === '2v2' ? 2 : 3, offset: 26, pieces: [-1, -1, -1, -1] },
    { id: 3, name: 'الأزرق', color: '#3b82f6', team: mode === '2v2' ? 2 : 4, offset: 39, pieces: [-1, -1, -1, -1] }
  ];
  document.getElementById('lobby').style.display = 'none';
  document.getElementById('game-container').style.display = 'flex';
  updateUI();
  drawBoard();
}

function rollDice() {
  if (!canRoll) return;
  canRoll = false;
  document.getElementById('roll-btn').disabled = true;

  let rolls = 0;
  let anim = setInterval(() => {
    document.getElementById('dice-display').innerText = Math.floor(Math.random() * 6) + 1;
    rolls++;
    if (rolls > 8) {
      clearInterval(anim);
      finalizeRoll();
    }
  }, 50);
}

function finalizeRoll() {
  diceValue = Math.floor(Math.random() * 6) + 1;
  document.getElementById('dice-display').innerText = diceValue;

  let p = players[currentTurn];
  let valid = getValidPieces(p, diceValue);

  if (valid.length === 0) {
    setLog(`❌ لا توجد حركة متاحة لـ ${p.name}`);
    setTimeout(nextTurn, 1000);
  } else if (valid.length === 1) {
    movePiece(p, valid[0]);
  } else {
    setLog(`👆 اضغط على القطعة التي تريد تحريكها (${diceValue} خطوات)`);
    drawBoard();
  }
}

function getValidPieces(player, dice) {
  let valid = [];
  player.pieces.forEach((pos, idx) => {
    if (pos === -1 && dice === 6) valid.push(idx);
    else if (pos >= 0 && pos + dice <= 56) valid.push(idx);
  });
  return valid;
}

function getGlobalIndex(player, step) {
  if (step < 0 || step > 50) return -1;
  return (player.offset + step) % 52;
}

function movePiece(player, pieceIdx) {
  let pos = player.pieces[pieceIdx];
  let extraTurn = (diceValue === 6);

  if (pos === -1) player.pieces[pieceIdx] = 0;
  else player.pieces[pieceIdx] += diceValue;

  let newPos = player.pieces[pieceIdx];

  // فحص الفوز الفوري للفريق
  if (player.pieces.every(s => s === 56)) {
    drawBoard();
    let msg = gameMode === '2v2'
      ? `🏆 انتهت اللعبة! الفريق ${player.team === 1 ? '(الأحمر والأخضر)' : '(الأصفر والأزرق)'} فاز بالمباراة!`
      : `🏆 مبروك! اللاعب ${player.name} فاز بالمباراة!`;
    setTimeout(() => { alert(msg); location.reload(); }, 200);
    return;
  }

  // خوارزمية التحالف والحماية والأكل
  if (newPos >= 0 && newPos <= 50) {
    let gIdx = getGlobalIndex(player, newPos);
    if (!SAFE_INDICES.includes(gIdx)) {
      let killed = checkCollision(player, gIdx);
      if (killed) extraTurn = true;
    }
  } else if (newPos === 56) {
    setLog(`🎯 قطعة وصلت للنهاية! رمية إضافية.`);
    extraTurn = true;
  }

  drawBoard();

  if (extraTurn) {
    setLog(`🔥 ${player.name} حصل على رمية إضافية!`);
    canRoll = true;
    document.getElementById('roll-btn').disabled = false;
  } else {
    nextTurn();
  }
}

function checkCollision(attacker, gIdx) {
  let enemies = [];
  players.forEach(p => {
    p.pieces.forEach((step, idx) => {
      if (getGlobalIndex(p, step) === gIdx) {
        if (p.team !== attacker.team) {
          enemies.push({ player: p, pieceIdx: idx });
        }
      }
    });
  });

  // حماية الزميل: لو 2 أو أكتر من الفريق الخصم واقفين سوا ميموتوش
  if (enemies.length >= 2) {
    setLog(`🛡️ تحالف محمي! لا يمكن أكل القطع المزدوجة.`);
    return false;
  }

  if (enemies.length === 1) {
    let victim = enemies[0];
    victim.player.pieces[victim.pieceIdx] = -1;
    setLog(`⚔️ ${attacker.name} أكل قطعة ${victim.player.name}!`);
    return true;
  }
  return false;
}

function nextTurn() {
  currentTurn = (currentTurn + 1) % 4;
  canRoll = true;
  document.getElementById('roll-btn').disabled = false;
  updateUI();
  drawBoard();
}

function updateUI() {
  let p = players[currentTurn];
  let badge = document.getElementById('turn-badge');
  badge.innerText = `دور: ${p.name}`;
  badge.style.backgroundColor = p.color;
  document.getElementById('team-label').innerText = gameMode === '2v2'
    ? (p.team === 1 ? 'فريق: الأحمر + الأخضر' : 'فريق: الأصفر + الأزرق')
    : 'نظام فردي';
}

function setLog(txt) {
  document.getElementById('status-log').innerText = txt;
}

// ================= رسم البوردة =================
function drawBoard() {
  ctx.clearRect(0, 0, 600, 600);

  for (let r = 0; r < 15; r++) {
    for (let c = 0; c < 15; c++) {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.strokeRect(c * CELL, r * CELL, CELL, CELL);
    }
  }

  fillCells(HOME_PATHS[0], '#fca5a5'); fillCell(6, 1, '#ef4444');
  fillCells(HOME_PATHS[1], '#86efac'); fillCell(1, 8, '#22c55e');
  fillCells(HOME_PATHS[2], '#fde047'); fillCell(8, 13, '#eab308');
  fillCells(HOME_PATHS[3], '#93c5fd'); fillCell(13, 6, '#3b82f6');

  SAFE_INDICES.forEach(idx => {
    let [r, c] = MAIN_PATH[idx];
    ctx.fillStyle = '#64748b';
    ctx.font = '20px Arial';
    ctx.fillText('★', c * CELL + 11, r * CELL + 27);
  });

  drawBase(0, 0, '#ef4444');
  drawBase(0, 9, '#22c55e');
  drawBase(9, 9, '#eab308');
  drawBase(9, 0, '#3b82f6');

  drawCenterTriangles();

  let validPieces = !canRoll ? getValidPieces(players[currentTurn], diceValue) : [];

  players.forEach((p, pIdx) => {
    p.pieces.forEach((step, idx) => {
      let [x, y] = getPieceCoords(pIdx, idx, step);

      x += (idx % 2 === 0 ? -4 : 4);
      y += (idx < 2 ? -4 : 4);

      if (pIdx === currentTurn && validPieces.includes(idx)) {
        ctx.beginPath();
        ctx.arc(x, y, 18, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fill();
    });
  });
}

function fillCell(r, c, color) {
  ctx.fillStyle = color;
  ctx.fillRect(c * CELL + 1, r * CELL + 1, CELL - 2, CELL - 2);
}

function fillCells(coords, color) {
  coords.forEach(([r, c]) => fillCell(r, c, color));
}

function drawBase(r, c, color) {
  ctx.fillStyle = color;
  ctx.fillRect(c * CELL, r * CELL, 6 * CELL, 6 * CELL);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect((c + 1) * CELL, (r + 1) * CELL, 4 * CELL, 4 * CELL, 16);
  ctx.fill();
}

function drawCenterTriangles() {
  const cx = 300, cy = 300;
  const tris = [
    { pts: [[240,240],[360,240]], color: '#22c55e' },
    { pts: [[360,240],[360,360]], color: '#eab308' },
    { pts: [[360,360],[240,360]], color: '#3b82f6' },
    { pts: [[240,360],[240,240]], color: '#ef4444' }
  ];
  tris.forEach(t => {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(t.pts[0][0], t.pts[0][1]);
    ctx.lineTo(t.pts[1][0], t.pts[1][1]);
    ctx.closePath();
    ctx.fillStyle = t.color;
    ctx.fill();
  });
}

function getPieceCoords(pIdx, pieceIdx, step) {
  let r, c;
  if (step === -1) {
    [r, c] = BASE_SPOTS[pIdx][pieceIdx];
  } else if (step <= 50) {
    let gIdx = getGlobalIndex(players[pIdx], step);
    [r, c] = MAIN_PATH[gIdx];
  } else {
    let homeStep = Math.min(step - 51, 5);
    [r, c] = HOME_PATHS[pIdx][homeStep];
  }
  return [c * CELL + CELL / 2, r * CELL + CELL / 2];
}

canvas.addEventListener('click', (e) => {
  if (canRoll) return;
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const clickX = (e.clientX - rect.left) * scaleX;
  const clickY = (e.clientY - rect.top) * scaleY;

  let p = players[currentTurn];
  let valid = getValidPieces(p, diceValue);

  for (let idx of valid) {
    let [px, py] = getPieceCoords(currentTurn, idx, p.pieces[idx]);
    if (Math.hypot(clickX - px, clickY - py) <= 22) {
      movePiece(p, idx);
      break;
    }
  }
});