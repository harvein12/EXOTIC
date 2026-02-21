const socket = io();

let user = { nombre: '', avatar: '😈', monedas: 0 };
let salaActual = '';

// --- NAVEGACIÓN Y AUTH ---
const show = (id) => {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById(id).classList.add('active');
};

const switchAuth = (tab) => {
    document.getElementById('f-login').classList.toggle('hidden', tab !== 'login');
    document.getElementById('f-register').classList.toggle('hidden', tab !== 'register');
    document.getElementById('tab-log').className = tab === 'login' ? 'tab active' : 'tab';
    document.getElementById('tab-reg').className = tab === 'register' ? 'tab active' : 'tab';
};

const cambiarSeccion = (idSeccion, elementoEnlace) => {
    document.querySelectorAll('.dashboard-section').forEach(sec => sec.classList.remove('active-sec'));
    document.getElementById(idSeccion).classList.add('active-sec');
    document.querySelectorAll('.nav-link').forEach(link => link.classList.remove('active'));
    elementoEnlace.classList.add('active');
};

// --- API LLAMADAS ---
async function registro() {
    const nombre = document.getElementById('r-user').value;
    const pass = document.getElementById('r-pass').value;
    if(!nombre || !pass) return alert("Completa los datos");
    const res = await fetch('/api/registro', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ nombre, password: pass, avatar: '😈' }) });
    const d = await res.json();
    if(d.success) { alert("¡Registrado!"); switchAuth('login'); } else alert(d.msg);
}

async function login() {
    const nombre = document.getElementById('l-user').value;
    const pass = document.getElementById('l-pass').value;
    if(!nombre || !pass) return alert("Ingresa usuario y contraseña");

    try {
        const res = await fetch('/api/login', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ nombre, password: pass }) });
        const d = await res.json();
        
        if(d.success) {
            user = { ...d.user, monedas: 0 }; 
            document.getElementById('welcome-name').innerText = user.nombre;
            document.getElementById('profile-name-display').innerText = user.nombre;
            
            // Entrar al panel principal
            show('view-dash');
        } else { 
            alert(d.msg); 
        }
    } catch(e) {
        alert("Error conectando al servidor.");
    }
}

// --- SOCIAL LOGIC ---
function renderizarHistoria(historia, contenedor, alPrincipio = false) {
    const postHTML = `
        <div class="social-post" id="post-${historia.id}">
            <div class="social-post-header"><span>👤 ${historia.autor}</span><span>Reciente</span></div>
            <div class="social-post-text">"${historia.texto}"</div>
            <button id="btn-like-${historia.id}" class="like-btn" onclick="darLike(${historia.id}, this)">
                ❤️ <span id="like-count-${historia.id}">${historia.likes}</span> Me gusta
            </button>
        </div>`;
    alPrincipio ? contenedor.insertAdjacentHTML('afterbegin', postHTML) : contenedor.insertAdjacentHTML('beforeend', postHTML);
}

function publicarHistoria() {
    const textarea = document.getElementById('new-story');
    const texto = textarea.value.trim();
    if(!texto) return alert("Escribe algo...");
    const nivelFalso = Math.floor(Math.random() * 10) + 1;
    socket.emit('nuevaHistoria', { autor: `Anónimo (Nivel ${nivelFalso})`, texto });
    textarea.value = '';
    user.monedas += 15; actualizarStats();
}

function darLike(id, btn) {
    if(btn.classList.contains('liked')) return;
    btn.classList.add('liked');
    socket.emit('darLikeHistoria', id);
    user.monedas += 2; actualizarStats();
}

function actualizarStats() {
    document.getElementById('user-coins').innerText = `🪙 ${user.monedas}`;
    document.getElementById('profile-coins-display').innerText = user.monedas;
}

// --- GAME LOGIC ---
function enviarRetoSecreto() {
    const input = document.getElementById('dashboard-custom-challenge');
    if (input.value.trim() !== '') {
        if (salaActual !== '') {
            // Si está jugando, lo manda a la partida
            socket.emit('agregarRetoCustom', { codigo: salaActual, texto: input.value });
            alert("¡Idea Exótica añadida a la ruleta de tu partida!");
            input.value = ''; // Limpiamos
        } else {
            // Si no está jugando, salta la alerta
            alert("⚠️ Primero debes Crear o Entrar a una sala para poder enviar un reto secreto.");
        }
    }
}

function crear(modo) { unirseSala(Math.random().toString(36).substring(7).toUpperCase(), modo); }
function unirse() { const c = document.getElementById('code-input').value.toUpperCase(); if(c) unirseSala(c, null); }

function unirseSala(codigo, modo) {
    salaActual = codigo;
    socket.emit('entrarSala', { codigo, modo, usuario: user });
    document.getElementById('room-code').innerText = codigo;
    show('view-lobby');
}

function abandonarSala() { salaActual = ''; show('view-dash'); }

function addManual() {
    const nombre = document.getElementById('manual-name').value.trim();
    if(nombre) {
        socket.emit('agregarJugadorManual', { codigo: salaActual, nombre });
        document.getElementById('manual-name').value = '';
    }
}

function iniciar() { nextTurn(); }

function nextTurn() {
    show('view-game');
    document.getElementById('card-text').innerText = "ELIGE TU VENENO";
    document.getElementById('target-text').innerText = "";
    document.getElementById('card-icon').innerText = "🔥";
    
    document.getElementById('box-controls').style.display = 'flex';
    document.getElementById('box-decision').classList.add('hidden');
    document.getElementById('btn-after-punish').classList.add('hidden');
    socket.emit('siguienteTurno', salaActual);
}

function ask(nivelDificultad) {
    document.getElementById('card-text').innerText = "Cargando Reto...";
    document.getElementById('box-controls').style.display = 'none'; 
    document.getElementById('box-decision').classList.remove('hidden'); 
    socket.emit('pedirReto', { codigo: salaActual, nivel: nivelDificultad });
}

function pedirCastigo() {
    socket.emit('pedirCastigo', salaActual);
    document.getElementById('box-decision').classList.add('hidden');
    document.getElementById('btn-after-punish').classList.remove('hidden');
}

// --- SOCKET LISTENERS ---
socket.on('cargarHistorias', (hs) => {
    const feed = document.getElementById('social-feed');
    if(feed) { feed.innerHTML = ''; hs.forEach(h => renderizarHistoria(h, feed)); }
});

socket.on('historiaRecibida', (h) => {
    const feed = document.getElementById('social-feed');
    if(feed) renderizarHistoria(h, feed, true);
});

socket.on('likeActualizado', ({ id, likes }) => {
    const span = document.getElementById(`like-count-${id}`);
    if(span) span.innerText = likes;
});

socket.on('actualizarSala', ({ jugadores }) => {
    const list = document.getElementById('player-list');
    if(list) list.innerHTML = jugadores.map(j => `<div class="p-row"><span>${j.avatar}</span> ${j.nombre}</div>`).join('');
    
    const btnStart = document.getElementById('btn-start');
    if(btnStart && jugadores.length > 1) btnStart.classList.remove('hidden');
});

socket.on('cambioDeTurno', ({ actor }) => {
    const display = document.getElementById('turn-display');
    if(display) display.innerText = `Turno de: ${actor.nombre}`;
});

socket.on('resultadoReto', ({ texto, victima }) => {
    document.getElementById('card-text').innerText = texto;
    document.getElementById('target-text').innerText = `PARA: ${victima}`;
    document.getElementById('card-icon').innerText = "😈";
});

socket.on('mostrarCastigo', (txt) => {
    document.getElementById('card-text').innerText = txt;
    document.getElementById('target-text').innerText = "💀 CASTIGO 💀";
    document.getElementById('card-icon').innerText = "🍷";
});
