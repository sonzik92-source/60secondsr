const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
canvas.width = 800; canvas.height = 600;

// ЗВУК
const bgMusic = new Audio('bg_music.mp3');
bgMusic.loop = true;
const entrySound = new Audio('door_open.mp3');

let day = 1;
let inventory = { food: 0, water: 0, med: 0, boots: 0 };
let pocket = []; 
let gameState = 'menu';
let historyLog = ["День 1: Мы в бункере. Снаружи пустота."];
let journalRead = false;
let saveliiHelped = false;
let rescueDay = -1;
let expedition = { member: null, daysLeft: 0 };

let group = {
    "Коля": { active: true, hp: 100, hunger: 0, thirst: 0, imgId: "char-main", normal: "char_normal.png", hungry: "char_hungry.png" },
    "Леончик": { active: false, hp: 100, hunger: 0, thirst: 0, imgId: "char-leon", normal: "char_leon.png", hungry: "char_leon_hungry.png" },
    "Адир": { active: false, hp: 100, hunger: 0, thirst: 0, imgId: "char-adir", normal: "char_adir.png", hungry: "char_adir_hungry.png" }
};

const player = { x: 400, y: 120, size: 25, speed: 3.5 }; // СКОРОСТЬ МЕНЬШЕ
const walls = [{x: 150, y: 150, w: 500, h: 20}, {x: 100, y: 350, w: 20, h: 200}, {x: 550, y: 400, w: 200, h: 20}];
const hatch = { x: 370, y: 20, w: 60, h: 60 }; 
let roomItems = [];
const keys = {};

// --- МОБИЛЬНОЕ УПРАВЛЕНИЕ ---
const joystickZone = document.getElementById('joystick-zone');
const joystickStick = document.getElementById('joystick-stick');
let jActive = false;

function handleJoystick(e) {
    if(!jActive) return;
    const t = e.touches[0];
    const r = joystickZone.getBoundingClientRect();
    const dx = t.clientX - (r.left + 50);
    const dy = t.clientY - (r.top + 50);
    const dist = Math.min(40, Math.hypot(dx, dy));
    const angle = Math.atan2(dy, dx);
    joystickStick.style.left = (30 + Math.cos(angle) * dist) + 'px';
    joystickStick.style.top = (30 + Math.sin(angle) * dist) + 'px';
    keys['KeyW'] = dy < -15; keys['KeyS'] = dy > 15;
    keys['KeyA'] = dx < -15; keys['KeyD'] = dx > 15;
}
joystickZone.addEventListener('touchstart', (e) => { jActive = true; handleJoystick(e); });
joystickZone.addEventListener('touchmove', (e) => { e.preventDefault(); handleJoystick(e); });
joystickZone.addEventListener('touchend', () => { 
    jActive = false; joystickStick.style.left = '30px'; joystickStick.style.top = '30px';
    keys['KeyW'] = keys['KeyS'] = keys['KeyA'] = keys['KeyD'] = false;
});
document.getElementById('mobile-action-btn').addEventListener('touchstart', (e) => { e.preventDefault(); keys['Space'] = true; });
document.getElementById('mobile-action-btn').addEventListener('touchend', () => { keys['Space'] = false; });

// --- ЛОГИКА ИГРЫ ---
function startGame() {
    bgMusic.play().catch(() => {});
    gameState = 'scavenge';
    document.getElementById('ui-menu').classList.add('hidden');
    document.getElementById('ui-scavenge').classList.remove('hidden');
    spawnItems();
    let timeLeft = 60;
    const tId = setInterval(() => {
        timeLeft--;
        document.getElementById('timer').innerText = timeLeft;
        if(timeLeft <= 0) { clearInterval(tId); finishScavenge(); }
    }, 1000);
    requestAnimationFrame(gameLoop);
}

function spawnItems() {
    roomItems = [];
    for(let i=0; i<45; i++) {
        let r = Math.random();
        let type = r < 0.4 ? 'food' : r < 0.8 ? 'water' : 'med';
        roomItems.push({ x: 50+Math.random()*700, y: 100+Math.random()*450, type, collected: false });
    }
}

window.onkeydown = (e) => keys[e.code] = true;
window.onkeyup = (e) => keys[e.code] = false;

function gameLoop() {
    if(gameState !== 'scavenge') return;
    let nx = player.x, ny = player.y;
    if(keys['KeyW']) ny -= player.speed; if(keys['KeyS']) ny += player.speed;
    if(keys['KeyA']) nx -= player.speed; if(keys['KeyD']) nx += player.speed;
    
    let col = walls.some(w => nx < w.x+w.w && nx+player.size > w.x && ny < w.y+w.h && ny+player.size > w.y);
    if(!col && nx > 0 && nx < 775 && ny > 0 && ny < 575) { player.x = nx; player.y = ny; }
    
    ctx.clearRect(0,0,800,600);
    ctx.fillStyle = '#1a252f'; ctx.fillRect(0,0,800,600);
    ctx.fillStyle = '#34495e'; walls.forEach(w => ctx.fillRect(w.x, w.y, w.w, w.h));
    ctx.fillStyle = '#e74c3c'; ctx.fillRect(hatch.x, hatch.y, hatch.w, hatch.h);

    roomItems.forEach(i => {
        if(!i.collected) {
            ctx.fillStyle = i.type==='food'?'#f1c40f':i.type==='water'?'#3498db':'#e74c3c';
            ctx.fillRect(i.x, i.y, 18, 18);
            if(Math.hypot(player.x-i.x, player.y-i.y) < 40 && keys['Space'] && pocket.length < 4) { 
                i.collected = true; pocket.push(i.type);
            }
        }
    });

    if(Math.hypot(player.x-(hatch.x+30), player.y-(hatch.y+30)) < 50 && keys['Space']) {
        pocket.forEach(t => inventory[t]++);
        pocket = [];
    }

    ctx.fillStyle = '#e67e22'; ctx.fillRect(player.x, player.y, player.size, player.size);
    document.getElementById('items-in-hand').innerText = pocket.length;
    requestAnimationFrame(gameLoop);
}

function finishScavenge() {
    gameState = 'bunker';
    document.getElementById('ui-scavenge').classList.add('hidden');
    document.getElementById('ui-bunker').classList.remove('hidden');
    updateBunkerUI();
}

function updateBunkerUI() {
    document.getElementById('inv-food').innerText = inventory.food;
    document.getElementById('inv-water').innerText = inventory.water;
    document.getElementById('inv-med').innerText = inventory.med;
    document.getElementById('inv-boots').innerText = inventory.boots;
    document.getElementById('day-num').innerText = day;
    
    for(let name in group) {
        let p = group[name];
        let img = document.getElementById(p.imgId);
        if (p.active && expedition.member !== name) {
            img.classList.remove('hidden');
            img.style.display = "block";
            img.src = (p.hunger > 2 || p.thirst > 2) ? p.hungry : p.normal;
        } else {
            img.classList.add('hidden');
            img.style.display = "none";
        }
    }
}

function nextDay() {
    day++; journalRead = false;
    const btn = document.getElementById('next-day-btn');
    btn.disabled = true; btn.classList.add('locked');

    let report = [`--- День ${day} ---`];

    // Вылазки и здоровье
    if(expedition.member) {
        expedition.daysLeft--;
        if(expedition.daysLeft <= 0) {
            let f = Math.floor(Math.random()*8)+1, w = Math.floor(Math.random()*8)+1, m = Math.floor(Math.random()*3);
            inventory.food += f; inventory.water += w; inventory.med += m;
            inventory.boots += (Math.random() < 0.3) ? 1 : 0;
            report.push(`${expedition.member} вернулся с припасами!`);
            expedition.member = null;
        }
    }
    for(let name in group) {
        let p = group[name]; if(!p.active || expedition.member === name) continue;
        p.hunger++; p.thirst++;
        if(p.hunger > 2) p.hp -= 20; if(p.thirst > 2) p.hp -= 25;
        if(p.hp <= 0) { p.active = false; report.push(`${name} погиб.`); }
    }

    // ЛОГИКА СОБЫТИЙ (С 6-ГО ДНЯ)
    if (day === 5 && !group["Леончик"].active) {
        triggerArrival("Леончик", "char_leon.png", "Дарова, это Леончик! Пустите?");
    } else if (day === 7 && !group["Адир"].active) {
        triggerArrival("Адир", "char_adir.png", "Салам, это Адир! Есть место?");
    } else if (day >= 6) {
        let dice = Math.random();
        if (day >= 16 && !saveliiHelped && dice < 0.1) {
            triggerSavelii();
        } else if (dice < (day >= 16 ? 0.3 : 0.2)) {
            triggerResourceEvent();
        } else {
            addJournalNote(report);
        }
    } else {
        report.push("Сегодня было тихо. Мы привыкаем к убежищу.");
    }

    if(saveliiHelped && day === rescueDay) { alert("ТАНК ПРИЕХАЛ! ПОБЕДА!"); location.reload(); }

    historyLog.push(...report);
    updateBunkerUI();
    if(!Object.values(group).some(p => p.active)) { alert("Все погибли."); location.reload(); }
}

function triggerResourceEvent() {
    const evs = [
        { n: "Грузовик", m: "Мы решили посмотреть что происходит на улице, ядом застрял грузовик с продуктами!", r: {f:8, w:4, m:0} },
        { n: "Колодец", m: "Мы решили посмотреть что происходит на улице, нашли старый колодец с чистой водой.", r: {f:0, w:8, m:0} },
        { n: "Аптечка", m: "Мы решили посмотреть что происходит на улице, в заброшенной скорой нашли лекарства.", r: {f:0, w:0, m:5} },
        { n: "Склад", m: "Мы решили посмотреть что происходит на улице, мы увидели маленький склад консервов. Удача!", r: {f:6, w:2, m:1} },
        { n: "Дождь", m: "Начался сильный ливень, мы решили набрать воды. Ливень наполнил все баки.", r: {f:0, w:7, m:0} },
        { n: "Посылка", m: "Мы услышали стук в дверь, странная посылка на пороге, мы решили открыть её.", r: {f:3, w:3, m:2} },
        { n: "Подвал", m: "Мы вспомнили, что у нас есть подвал, подвале дома были запасы.", r: {f:5, w:5, m:1} },
        { n: "Тайник", m: "Коля нашел свой старый тайник.", r: {f:2, w:1, m:1} }
    ];
    let e = evs[Math.floor(Math.random()*evs.length)];
    showEvent("box.png", e.n, e.m, [{text: "Забрать", cb: () => {
        inventory.food += e.r.f; inventory.water += e.r.w; inventory.med += e.r.m;
        hideEvent();
    }}]);
}

function addJournalNote(report) {
    const notes = [
        "Сегодня у нас исчезла консерва с едой, мы очень долго ее искали, а потом нашли ее в под столом. Интересно, как она туда попала?",
        "Адир утверждает, что видел за дверью гигантского мандарина.",
        "Коля пытался поймать Wi-Fi на кастрюлю. Не вышло.",
        "Леончик поет песни 2000-х весь день. Очень громко.",
        "В бункере пахнет сыростью. Нужно проветрить, но нельзя.",
        "Нашли зеркало. Мы выглядим как зомби.",
        "Кто-то съел последний сахар. Подозреваем всех.",
        "Адир нарисовал на стене окно. Стало чуть веселее.",
        "Слышали какой-то гул сверху. Страшно.",
        "Коля нашел старый журнал комиксов. Читаем по очереди.",
        "Леончик мечтает о большой пицце. Мы тоже.",
        "Сегодня был день тишины. Мы просто спали.",
        "Нашли колоду карт. Играем на щелбаны.",
        "Коля поймал паука и назвал его Аркадием."
    ];
    report.push(notes[Math.floor(Math.random()*notes.length)]);
}

function triggerArrival(name, img, msg) {
    showEvent(img, name, msg, [
        {text: "Впустить", cb: () => { entrySound.play(); group[name].active = true; inventory.food += 3; inventory.water += 3; hideEvent(); }},
        {text: "Нет", cb: hideEvent}
    ]);
}

function triggerSavelii() {
    showEvent("savelii.png", "Савелий", "Нужна обувь, чтобы пригнать танк через 15 дней!", [
        {text: "Отдать обувь", cb: () => {
            if(inventory.boots > 0) { inventory.boots--; saveliiHelped = true; rescueDay = day + 15; hideEvent(); } 
            else { alert("Нет обуви!"); }
        }},
        {text: "Уйти", cb: hideEvent}
    ]);
}

function toggleJournal() {
    journalRead = true;
    const btn = document.getElementById('next-day-btn');
    btn.disabled = false; btn.classList.remove('locked');
    document.getElementById('journal-overlay').classList.toggle('hidden');
    renderJournal();
}

function renderJournal() {
    let html = "";
    for(let name in group) {
        let p = group[name]; if(!p.active) continue;
        html += `<div class="char-card"><b>${name}</b> [HP:${p.hp}%] Г:${p.hunger} Ж:${p.thirst}<br>
            <button onclick="useItem('food','${name}')">Еда</button>
            <button onclick="useItem('water','${name}')">Вода</button>
            <button onclick="useItem('med','${name}')">💊</button>
            <button onclick="startExpedition('${name}')" style="background:#8e44ad;color:white">🏃</button>
        </div>`;
    }
    document.getElementById('journal-stats').innerHTML = html;
    document.getElementById('journal-log').innerHTML = historyLog.slice(-5).map(l => `<p>${l}</p>`).join("");
}

function useItem(type, name) {
    if(inventory[type] > 0) {
        let p = group[name];
        if(type === 'food' && p.hunger > 0) { inventory.food--; p.hunger = 0; }
        else if(type === 'water' && p.thirst > 0) { inventory.water--; p.thirst = 0; }
        else if(type === 'med') { inventory.med--; p.hp = Math.min(100, p.hp+40); }
        updateBunkerUI(); renderJournal();
    }
}

function startExpedition(name) {
    if(expedition.member) return;
    expedition.member = name; expedition.daysLeft = 5;
    toggleJournal(); updateBunkerUI();
}

function showEvent(img, name, msg, actions) {
    document.getElementById('event-img').src = img;
    document.getElementById('event-name').innerText = name;
    document.getElementById('event-msg').innerText = msg;
    const box = document.getElementById('event-actions'); box.innerHTML = '';
    actions.forEach(a => {
        let b = document.createElement('button'); b.innerText = a.text; b.onclick = a.cb; box.appendChild(b);
    });
    document.getElementById('event-window').classList.remove('hidden');
}
function hideEvent() { document.getElementById('event-window').classList.add('hidden'); updateBunkerUI(); }