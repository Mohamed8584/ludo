const canvas = document.getElementById('board'), ctx = canvas.getContext('2d'), CELL = 40;
const masterDice = document.getElementById('master-dice');
const DICE_ICONS = new Array('🎲', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅');

const DICE_POSITIONS = new Array(
  { top: '20%', left: '20%' },
  { top: '20%', left: '80%' },
  { top: '80%', left: '80%' },
  { top: '80%', left: '20%' }
);

let gameMode = '2v2', currentTurn = 0, diceValue = 0, canRoll = true, isWalking = false;
let consecutiveSixes = 0, players = new Array();

const MAIN_PATH = new Array([6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6],[13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0]);
const HOME_PATHS = new Array([[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]],[[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]],[[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]],[[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]]);
const BASE_SPOTS = new Array([[1.6,1.6],[1.6,3.4],[3.4,1.6],[3.4,3.4]],[[1.6,10.6],[1.6,12.4],[3.4,10.6],[3.4,12.4]],[[10.6,10.6],[10.6,12.4],[12.4,10.6],[12.4,12.4]],[[10.6,1.6],[10.6,3.4],[12.4,1.6],[12.4,3.4]]);
const SAFE_INDICES = new Array(0, 8, 13, 21, 26, 34, 39, 47);

function startGame(mode) {
  gameMode = mode;
  players = new Array(
    { id: 0, name: 'الأحمر', color: '#dc2626', dark: '#7f1d1d', team: 1, offset: 0, pieces: new Array(-1, -1, -1, -1) },
    { id: 1, name: 'الأخضر', color: '#16a34a', dark: '#14532d', team: mode === '2v2' ? 1 : 2, offset: 13, pieces: new Array(-1, -1, -1, -1) },
    { id: 2, name: 'الأصفر', color: '#ca8a04', dark: '#713f12', team: mode === '2v2' ? 2 : 3, offset: 26, pieces: new Array(-1, -1, -1, -1) },
    { id: 3, name: 'الأزرق', color: '#2563eb', dark: '#1e3a8a', team: mode === '2v2' ? 2 : 4, offset: 39, pieces: new Array(-1, -1, -1, -1) }
  );
  document.getElementById('lobby').style.display = 'none';
  document.getElementById('game-container').style.display = 'flex';
  updateTurnUI();
  drawBoard();
}

function rollDice() {
  if (!canRoll || isWalking) return;
  canRoll = false;
  masterDice.classList.add('dice-spinning');

  let rolls = 0, anim = setInterval(() => {
    masterDice.innerText = DICE_ICONS[Math.floor(Math.random() * 6) + 1];
    if (++rolls > 9) {
      clearInterval(anim);
      masterDice.classList.remove('dice-spinning');
      handleDiceResult();
    }
  }, 45);
}

function handleDiceResult() {
  diceValue = Math.floor(Math.random() * 6) + 1;
  masterDice.innerText = DICE_ICONS[diceValue];
  masterDice.style.color = (diceValue === 6) ? '#dc2626' : '#0f172a';

  if (diceValue === 6) {
    consecutiveSixes++;
    if (consecutiveSixes === 3) {
      setLog('🚫 ثلاث ستات متتالية! ضاع الدور وانتقل للي بعده.');
      consecutiveSixes = 0;
      setTimeout(nextTurn, 1200);
      return;
    }
  } else {
    consecutiveSixes = 0;
  }

  let p = players[currentTurn], valid = getValidPieces(p, diceValue);
  if (valid.length === 0) {
    setLog('❌ لا توجد حركة متاحة لـ ' + p.name);
    setTimeout(nextTurn, 1000);
  } else if (valid.length === 1) {
    setTimeout(() => walkPieceStepByStep(p, valid[0]), 250);
  } else {
    setLog('👆 اختر جندي لتحريكه (' + diceValue + ' خطوات)');
    drawBoard();
  }
}

function getValidPieces(player, dice) {
  let valid = new Array();
  player.pieces.forEach((pos, idx) => {
    if ((pos === -1 && dice === 6) || (pos >= 0 && pos + dice <= 56)) valid.push(idx);
  });
  return valid;
}

function getGlobalIndex(player, step) { return (step < 0 || step > 50) ? -1 : (player.offset + step) % 52; }

function walkPieceStepByStep(player, pieceIdx) {
  isWalking = true;
  let stepsToMove = (player.pieces[pieceIdx] === -1) ? 1 : diceValue;
  let stepsDone = 0;

  let stepTimer = setInterval(() => {
    if (player.pieces[pieceIdx] === -1) player.pieces[pieceIdx] = 0;
    else player.pieces[pieceIdx] += 1;

    stepsDone++;
    drawBoard();

    if (stepsDone >= stepsToMove) {
      clearInterval(stepTimer);
      isWalking = false;
      finishMove(player, pieceIdx);
    }
  }, 140);
}
function finishMove(player, pieceIdx) {
  let newPos = player.pieces[pieceIdx];
  let extraTurn = (diceValue === 6);

  if (player.pieces.every(s => s === 56)) {
    let msg = gameMode === '2v2' ? '🏆 مبروك! الفريق ' + (player.team === 1 ? '(الأحمر والأخضر)' : '(الأصفر والأزرق)') + ' فاز!' : '🏆 مبروك! اللاعب ' + player.name + ' فاز!';
    setTimeout(() => { alert(msg); location.reload(); }, 200);
    return;
  }

  if (newPos >= 0 && newPos <= 50) {
    let gIdx = getGlobalIndex(player, newPos);
    if (!SAFE_INDICES.includes(gIdx) && checkCollision(player, gIdx)) extraTurn = true;
  } else if (newPos === 56) {
    setLog('🎯 جندي وصل للنهاية! رمية إضافية.');
    extraTurn = true;
  }

  drawBoard();

  if (extraTurn) {
    setLog('🔥 ' + player.name + ' حصل على رمية إضافية!');
    canRoll = true;
  } else {
    nextTurn();
  }
}

function checkCollision(attacker, gIdx) {
  let enemies = new Array();
  players.forEach(p => p.pieces.forEach((step, idx) => {
    if (getGlobalIndex(p, step) === gIdx && p.team !== attacker.team) enemies.push({ player: p, pieceIdx: idx });
  }));
  if (enemies.length >= 2) { setLog('🛡️ حماية مزدوجة! لا يمكن أكل الجنود هنا.'); return false; }
  if (enemies.length === 1) {
    enemies[0].player.pieces[enemies[0].pieceIdx] = -1;
    setLog('⚔️ ' + attacker.name + ' أكل جندي ' + enemies[0].player.name + '!');
    return true;
  }
  return false;
}

function nextTurn() {
  consecutiveSixes = 0;
  currentTurn = (currentTurn + 1) % 4;
  canRoll = true;
  updateTurnUI();
  drawBoard();
}

function updateTurnUI() {
  let p = players[currentTurn];
  masterDice.style.top = DICE_POSITIONS[currentTurn].top;
  masterDice.style.left = DICE_POSITIONS[currentTurn].left;
  masterDice.style.borderColor = p.color;
  masterDice.innerText = '🎲';
  masterDice.style.color = '#0f172a';

  document.getElementById('turn-label').innerText = 'دور: ' + p.name;
  document.getElementById('turn-label').style.color = p.color;
  document.getElementById('team-label').innerText = gameMode === '2v2'
    ? (p.team === 1 ? '🛡️ فريق: الأحمر + الأخضر' : '🛡️ فريق: الأصفر + الأزرق')
    : '⚔️ نظام فردي';
  setLog('دور ' + p.name + ' - اضغط على النرد');
}

function setLog(txt) { document.getElementById('status-log').innerText = txt; }
function drawBoard() {
  ctx.clearRect(0, 0, 600, 600);
  
  // 1. رسم شبكة المربعات
  for (let r = 0; r < 15; r++) {
    for (let c = 0; c < 15; c++) {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(c * CELL, r * CELL, CELL, CELL);
    }
  }

  // 2. تلوين مسارات الفوز ونقاط البداية
  HOME_PATHS[0].forEach(i => fillCell(i[0], i[1], '#fca5a5')); fillCell(6, 1, '#dc2626');
  HOME_PATHS[1].forEach(i => fillCell(i[0], i[1], '#86efac')); fillCell(1, 8, '#16a34a');
  HOME_PATHS[2].forEach(i => fillCell(i[0], i[1], '#fde047')); fillCell(8, 13, '#ca8a04');
  HOME_PATHS[3].forEach(i => fillCell(i[0], i[1], '#93c5fd')); fillCell(13, 6, '#2563eb');

  // 3. توضيح مربعات الأمان والنجوم بشكل بارز جداً
  SAFE_INDICES.forEach(idx => {
    let r = MAIN_PATH[idx][0], c = MAIN_PATH[idx][1];
    let isStartCell = (idx % 13 === 0);
    
    // تلوين خلفية مربع النجمة العادي بلون رمادي واضح
    if (!isStartCell) {
      fillCell(r, c, '#e2e8f0');
      ctx.strokeStyle = '#94a3b8';
      ctx.strokeRect(c * CELL + 1, r * CELL + 1, CELL - 2, CELL - 2);
    }

    // رسم النجمة كبيرة وواضحة
    ctx.font = 'bold 26px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isStartCell ? '#ffffff' : '#f59e0b';
    ctx.fillText('★', c * CELL + 20, r * CELL + 21);
    ctx.lineWidth = 1;
    ctx.strokeStyle = isStartCell ? '#000000' : '#b45309';
    ctx.strokeText('★', c * CELL + 20, r * CELL + 21);
  });

  // 4. رسم البيوت الأربعة ومثلثات المنتصف
  drawBase(0, 0, '#dc2626', '#fee2e2', 0);
  drawBase(0, 9, '#16a34a', '#dcfce7', 1);
  drawBase(9, 9, '#ca8a04', '#fef9c3', 2);
  drawBase(9, 0, '#2563eb', '#dbeafe', 3);

  const tris = new Array(
    { pts: [[240,240],[360,240]], color: '#16a34a' },
    { pts: [[360,240],[360,360]], color: '#ca8a04' },
    { pts: [[360,360],[240,360]], color: '#2563eb' },
    { pts: [[240,360],[240,240]], color: '#dc2626' }
  );
  tris.forEach(t => {
    ctx.beginPath(); ctx.moveTo(300, 300);
    ctx.lineTo(t.pts[0][0], t.pts[0][1]); ctx.lineTo(t.pts[1][0], t.pts[1][1]);
    ctx.closePath(); ctx.fillStyle = t.color; ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  });

  // 5. رسم الجنود بشكل بيدق Ludo Club الحقيقي (Pawn 3D)
  let validPieces = (!canRoll && !isWalking) ? getValidPieces(players[currentTurn], diceValue) : new Array();
  
  players.forEach((p, pIdx) => p.pieces.forEach((step, idx) => {
    let coords = getPieceCoords(pIdx, idx, step);
    let x = coords[0] + (step !== -1 ? (idx % 2 === 0 ? -4 : 4) : 0);
    let y = coords[1] + (step !== -1 ? (idx < 2 ? -4 : 4) : 0);

    // هالة ذهبية حول الجندي المتاح للتحريك
    if (pIdx === currentTurn && validPieces.includes(idx)) {
      ctx.beginPath();
      ctx.arc(x, y, 21, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.45)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#f59e0b';
      ctx.stroke();
    }

    drawLudoPawn(x, y, p.color, p.dark);
  }));
}

// دالة رسم بيدق Ludo Club ثلاثي الأبعاد
function drawLudoPawn(x, y, mainColor, darkColor) {
  // ظل البيدق على الأرض
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 12, 5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fill();

  // جسم البيدق المخروطي (القاعدة)
  ctx.beginPath();
  ctx.moveTo(x - 11, y + 11);
  ctx.quadraticCurveTo(x - 8, y - 2, x, y - 4);
  ctx.quadraticCurveTo(x + 8, y - 2, x + 11, y + 11);
  ctx.closePath();
  ctx.fillStyle = mainColor;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  // رأس البيدق الدائرية
  ctx.beginPath();
  ctx.arc(x, y - 8, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = mainColor;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  // لمعة بيضاء على الرأس
  ctx.beginPath();
  ctx.arc(x - 2.5, y - 10, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.fill();
}

function fillCell(r, c, color) { ctx.fillStyle = color; ctx.fillRect(c * CELL + 1, r * CELL + 1, CELL - 2, CELL - 2); }
function drawBase(r, c, mainColor, lightColor, pIdx) {
  ctx.fillStyle = mainColor; ctx.fillRect(c * CELL, r * CELL, 6 * CELL, 6 * CELL);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect((c + 1) * CELL, (r + 1) * CELL, 4 * CELL, 4 * CELL, 20); ctx.fill();
  BASE_SPOTS[pIdx].forEach(s => { ctx.beginPath(); ctx.arc(s[1]*CELL+20, s[0]*CELL+20, 15, 0, Math.PI*2); ctx.fillStyle = lightColor; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = mainColor; ctx.stroke(); });
}

function getPieceCoords(pIdx, pieceIdx, step) {
  let r, c;
  if (step === -1) { r = BASE_SPOTS[pIdx][pieceIdx][0]; c = BASE_SPOTS[pIdx][pieceIdx][1]; }
  else if (step <= 50) { let gIdx = getGlobalIndex(players[pIdx], step); r = MAIN_PATH[gIdx][0]; c = MAIN_PATH[gIdx][1]; }
  else { let homeStep = Math.min(step - 51, 5); r = HOME_PATHS[pIdx][homeStep][0]; c = HOME_PATHS[pIdx][homeStep][1]; }
  return new Array(c * CELL + 20, r * CELL + 20);
}

canvas.addEventListener('click', (e) => {
  if (canRoll || isWalking) return;
  const rect = canvas.getBoundingClientRect(), clickX = (e.clientX - rect.left) * (canvas.width / rect.width), clickY = (e.clientY - rect.top) * (canvas.height / rect.height);
  let p = players[currentTurn];
  for (let idx of getValidPieces(p, diceValue)) {
    let coords = getPieceCoords(currentTurn, idx, p.pieces[idx]);
    if (Math.hypot(clickX - coords[0], clickY - coords[1]) <= 24) { walkPieceStepByStep(p, idx); break; }
  }
});
