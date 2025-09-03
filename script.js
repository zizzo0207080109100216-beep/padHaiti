const state = {
  mode: 'adult',
  placed: new Set(),
  rotationMap: {},
  selectedPad: null,
  isWetCleaned: false, // 水濡れが拭き取られたか
  isHairyShaved: false // 胸毛が剃られたか
};
const modeAdultBtn = document.getElementById('modeAdult');
const modeChildBtn = document.getElementById('modeChild');
const modeWetBtn = document.getElementById('modeWet');
const modeHairyBtn = document.getElementById('modeHairy');
const adultView = document.getElementById('adultView');
const childView = document.getElementById('childView');
const messageEl = document.getElementById('message');
const instructionMessageEl = document.getElementById('instructionMessage');
const padsRow = document.getElementById('padsRow');
const toolsRow = document.getElementById('toolsRow'); // toolsRowを取得

const wetOverlay = document.getElementById('wetOverlay');
const hairyOverlay = document.getElementById('hairyOverlay');

const towelTool = document.getElementById('towel'); // タオルツールを取得
const razorTool = document.getElementById('razor'); // カミソリツールを取得

function setMode(m) {
  state.mode = m;
  
  document.querySelectorAll('.modes .btn').forEach(btn => btn.classList.remove('active'));

  if (m === 'adult') modeAdultBtn.classList.add('active');
  else if (m === 'child') modeChildBtn.classList.add('active');
  else if (m === 'wet') modeWetBtn.classList.add('active');
  else if (m === 'hairy') modeHairyBtn.classList.add('active');

  adultView.style.display = (m === 'adult' || m === 'wet' || m === 'hairy') ? '' : 'none';
  childView.style.display = (m === 'child') ? '' : 'none';

  // 水濡れと胸毛のオーバーレイ表示を制御（状態に応じて）
  wetOverlay.style.display = (m === 'wet' && !state.isWetCleaned) ? '' : 'none';
  hairyOverlay.style.display = (m === 'hairy' && !state.isHairyShaved) ? '' : 'none';

  // パッドとツールの表示/非表示を制御
  document.querySelectorAll('.pad').forEach(p => {
    const type = p.dataset.type;
    // 成人・水濡れ・胸毛モードは成人パッド、小児モードは小児パッドを表示
    // ただし、水濡れ/胸毛モードでまだ処理が完了していない場合はパッドは非表示
    const showAdultPads = (m === 'adult') || (m === 'wet' && state.isWetCleaned) || (m === 'hairy' && state.isHairyShaved);
    const showChildPads = (m === 'child');
    p.style.display = ((type === 'adult' && showAdultPads) || (type === 'child' && showChildPads)) ? 'flex' : 'none';
    p.style.position = 'static';
    p.style.transform = 'rotate(90deg)';
    state.rotationMap[p.id] = 90;
    p.style.pointerEvents = 'auto'; // パッドのポインターイベントを有効に
  });

  // ツール（タオル、カミソリ）の表示/非表示を制御
  document.querySelectorAll('.tool').forEach(tool => {
      tool.style.display = (tool.dataset.modeTarget === m && (
          (m === 'wet' && !state.isWetCleaned) ||
          (m === 'hairy' && !state.isHairyShaved)
      )) ? 'flex' : 'none';
      tool.style.position = 'static';
      tool.style.left = '';
      tool.style.top = '';
      tool.style.pointerEvents = 'auto'; // ツールのポインターイベントを有効に
  });

  // メッセージの更新
  if (m === 'adult') {
    instructionMessageEl.textContent = 'ヒント：患者の向きを必ず確認してください。画面上で表示される左右は「患者」視点です（患者の右＝画面右）。';
  } else if (m === 'child') {
    instructionMessageEl.textContent = 'ヒント：小児用のパッドを使用し、胸と背中に貼ってください。';
  } else if (m === 'wet') {
    if (!state.isWetCleaned) {
        instructionMessageEl.textContent = '重要：電極パッドを貼る部分が水で濡れていれば、タオルなどで拭き取ってください。';
    } else {
        instructionMessageEl.textContent = '水滴を拭き取りました。電極パッドを貼ってください。';
    }
  } else if (m === 'hairy') {
    if (!state.isHairyShaved) {
        instructionMessageEl.textContent = '重要：電極パッドを貼る部分に胸毛が濃ければ、カミソリで剃ってください。';
    } else {
        instructionMessageEl.textContent = '胸毛を剃りました。電極パッドを貼ってください。';
    }
  }

  messageEl.textContent = '';
  state.placed.clear();
  state.selectedPad = null;
  document.querySelectorAll('.zone').forEach(z => {
    z.classList.remove('wrong');
    z.style.strokeDasharray = '3';
    z.style.fill = '';
  });
}
modeAdultBtn.addEventListener('click', () => setMode('adult'));
modeChildBtn.addEventListener('click', () => setMode('child'));
modeWetBtn.addEventListener('click', () => {
    state.isWetCleaned = false; // 水濡れモードに切り替えたらリセット
    setMode('wet');
});
modeHairyBtn.addEventListener('click', () => {
    state.isHairyShaved = false; // 胸毛モードに切り替えたらリセット
    setMode('hairy');
});
setMode('adult');

let dragItem = null,
  pointerOffset = {
    x: 0,
    y: 0
  };

function pointerDown(e) {
  dragItem = e.currentTarget;
  // パッドとツールの両方でドラッグできるようにする
  if (!dragItem.classList.contains('pad') && !dragItem.classList.contains('tool')) return;

  state.selectedPad = dragItem; // selectedPadは、ドラッグ中のアイテムを指す
  dragItem.classList.add('dragging');
  const rect = dragItem.getBoundingClientRect();
  pointerOffset.x = (e.clientX || e.touches?.[0]?.clientX) - rect.left;
  pointerOffset.y = (e.clientY || e.touches?.[0]?.clientY) - rect.top;
  dragItem.style.position = 'absolute';
  dragItem.style.zIndex = 9999;
  moveToClient(dragItem, e.clientX || (e.touches && e.touches[0].clientX), e.clientY || (e.touches && e.touches[0].clientY));
  window.addEventListener('pointermove', pointerMove);
  window.addEventListener('pointerup', pointerUp);
  e.preventDefault();
}

function pointerMove(e) {
  if (!dragItem) return;
  moveToClient(dragItem, e.clientX, e.clientY);

  // ここに水濡れ/胸毛の拭き取り/剃り処理ロジックを追加（次回のステップで）
  // 例: タオルがwetOverlayの上にあるときにwetOverlayのopacityを下げる
}


function pointerUp(e) {
  if (!dragItem) return;
  const clientX = e.clientX,
    clientY = e.clientY;
  
  dragItem.classList.remove('dragging');

  // ドラッグアイテムがパッドの場合の処理
  if (dragItem.classList.contains('pad')) {
    // 水濡れ/胸毛モードでまだ処理が完了していない場合はパッドを元の位置に戻す
    if ((state.mode === 'wet' && !state.isWetCleaned) || (state.mode === 'hairy' && !state.isHairyShaved)) {
        dragItem.style.position = 'static';
        dragItem.style.left = '';
        dragItem.style.top = '';
        messageEl.textContent = ''; // メッセージをクリア
        dragItem = null;
        return;
    }

    let zones = [];
    if (state.mode === 'adult' || state.mode === 'wet' || state.mode === 'hairy') zones = Array.from(document.querySelectorAll('#adultView .zone'));
    else zones = [document.getElementById('childFrontChestZone'), document.getElementById('childBackZone')];
    let droppedIn = null;
    for (const z of zones) {
      const r = z.getBoundingClientRect();
      if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
        droppedIn = z;
        break;
      }
    }

    const padRect = dragItem.getBoundingClientRect();
    const padCenterX = padRect.left + (padRect.width / 2);
    const padCenterY = padRect.top + (padRect.height / 2);
    let closestZone = null;
    let minDistance = Infinity;
    for (const z of zones) {
      const zoneRect = z.getBoundingClientRect();
      const zoneCenterX = zoneRect.left + (zoneRect.width / 2);
      const zoneCenterY = zoneRect.top + (zoneRect.height / 2);
      const distance = Math.sqrt(Math.pow(padCenterX - zoneCenterX, 2) + Math.pow(padCenterY - zoneCenterY, 2));
      if (distance < minDistance) {
        minDistance = distance;
        closestZone = z;
      }
    }

    if (droppedIn) {
      const expected = droppedIn.dataset.pad;
      if (expected === dragItem.dataset.for) {
        droppedIn.style.fill = 'rgba(16,185,129,0.18)';
        droppedIn.style.strokeDasharray = '';
        const zoneRect = droppedIn.getBoundingClientRect();
        const padRect = dragItem.getBoundingClientRect();
        const centerX = zoneRect.left + (zoneRect.width / 2) - (padRect.width / 2);
        const centerY = zoneRect.top + (zoneRect.height / 2) - (padRect.height / 2);
        dragItem.style.left = centerX + 'px';
        dragItem.style.top = centerY + 'px';
        dragItem.style.pointerEvents = 'none';
        state.placed.add(dragItem.id);
        if ((state.mode === 'adult' || state.mode === 'wet' || state.mode === 'hairy') && state.placed.has('pad1') && state.placed.has('pad2')) messageEl.textContent = '🎉 成人モード 正しい位置にパッドがあります';
        if (state.mode === 'child' && state.placed.has('cpad1') && state.placed.has('cpad2')) messageEl.textContent = '🎉 小児モード 正しい位置にパッドがあります';
      } else {
        droppedIn.classList.add('wrong');
        messageEl.textContent = '❌ 間違った位置です。もう一度置いてください。';
        dragItem.style.transition = 'transform .2s';
        setTimeout(() => {
          dragItem.style.transition = '';
        }, 220);
      }
    } else {
      const expected = closestZone ? closestZone.dataset.pad : null;
      if (expected === dragItem.dataset.for && minDistance < 100) {
        messageEl.textContent = '👍 Good!';
      } else {
        messageEl.textContent = '';
      }
    }
  } 
  // ドラッグアイテムがツールのパッドの場合の処理
  else if (dragItem.classList.contains('tool')) {
    // ツールをドラッグして放した場合、元の場所に戻す
    dragItem.style.position = 'static';
    dragItem.style.left = '';
    dragItem.style.top = '';

    // ここに水濡れ/胸毛の拭き取り/剃り完了判定ロジックを追加（次回のステップで）
    // 現時点では、ツールを離しただけで完了と仮定
    if (dragItem.id === 'towel' && state.mode === 'wet') {
        state.isWetCleaned = true;
        setMode('wet'); // モードを再設定してメッセージとパッド表示を更新
    } else if (dragItem.id === 'razor' && state.mode === 'hairy') {
        state.isHairyShaved = true;
        setMode('hairy'); // モードを再設定してメッセージとパッド表示を更新
    }
  }


  window.removeEventListener('pointermove', pointerMove);
  window.removeEventListener('pointerup', pointerUp);
  dragItem = null;
}

function moveToClient(el, clientX, clientY) {
  if (clientX == null || clientY == null) return;
  el.style.left = (clientX - pointerOffset.x) + 'px';
  el.style.top = (clientY - pointerOffset.y) + 'px';
}
document.querySelectorAll('.pad').forEach(p => {
  p.addEventListener('pointerdown', pointerDown);
});
// ツールにもイベントリスナーを追加
document.querySelectorAll('.tool').forEach(t => {
    t.addEventListener('pointerdown', pointerDown);
});

// パッド回転ボタン（成人 & 小児）
document.getElementById('rotatePad').addEventListener('click', () => {
  const pad = state.selectedPad;
  if (!pad || !pad.classList.contains('pad')) return; // パッドのみ回転可能
  state.rotationMap[pad.id] = (state.rotationMap[pad.id] + 90) % 360;
  pad.style.transform = `rotate(${state.rotationMap[pad.id]}deg)`;
});

// リセット
document.getElementById('resetAll').addEventListener('click', () => {
  document.querySelectorAll('.pad').forEach(p => {
    p.style.position = 'static';
    p.style.left = '';
    p.style.top = '';
    p.style.pointerEvents = 'auto';
    p.classList.remove('dragging');
    
    p.style.transform = 'rotate(90deg)';
    state.rotationMap[p.id] = 90;
  });
  // ツールもリセット
  document.querySelectorAll('.tool').forEach(t => {
      t.style.position = 'static';
      t.style.left = '';
      t.style.top = '';
      t.style.pointerEvents = 'auto';
      t.classList.remove('dragging');
  });

  state.placed.clear();
  state.isWetCleaned = false; // 水濡れ状態をリセット
  state.isHairyShaved = false; // 胸毛状態をリセット
  messageEl.textContent = '';
  setMode(state.mode); // これにより、現在のモードのメッセージと表示が更新される
  state.selectedPad = null;
  document.querySelectorAll('.zone').forEach(z => {
    z.style.fill = '';
    z.style.strokeDasharray = '3';
    z.classList.remove('wrong');
  });
});