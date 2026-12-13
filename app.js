// Elementos del DOM
const miIdEl = document.getElementById("mi-id");
const btnCopiar = document.getElementById("btn-copiar");
const inputRivalId = document.getElementById("input-rival-id");
const btnConectar = document.getElementById("btn-conectar");
const estadoEl = document.getElementById("estado");
const celdas = document.querySelectorAll(".celda");
const btnReiniciar = document.getElementById("btn-reiniciar");

// Estado del juego
let peer = null;
let conn = null;
let miSimbolo = null; // "X" (host) o "O" (invitado)
let turnoActual = "X";
let tablero = Array(9).fill("");
let juegoActivo = false;

const COMBINACIONES_GANADORAS = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // Filas
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // Columnas
  [0, 4, 8], [2, 4, 6]             // Diagonales
];

// 1. Inicializar PeerJS (genera un ID único en la red)
function iniciarPeer() {
  // Generamos un ID corto de 5 caracteres para que sea cómodo de copiar
  const idCorto = Math.random().toString(36).substring(2, 7).toUpperCase();
  peer = new Peer(idCorto);

  peer.on("open", (id) => {
    miIdEl.textContent = id;
    btnCopiar.disabled = false;
    btnConectar.disabled = false;
    estadoEl.textContent = "Listo. Pasá tu ID o unite a una sala.";
  });

  // Si alguien se conecta a mí -> Yo soy el Host ("X")
  peer.on("connection", (conexionEntrante) => {
    if (conn) {
      conexionEntrante.close(); // Solo permitimos 1 rival
      return;
    }
    miSimbolo = "X";
    configurarConexion(conexionEntrante);
  });

  peer.on("error", (err) => {
    estadoEl.textContent = `Error de red: ${err.type}`;
  });
}

// 2. Conectarse a un rival -> Yo soy el Invitado ("O")
btnConectar.addEventListener("click", () => {
  const idDestino = inputRivalId.value.trim().toUpperCase();
  if (!idDestino || idDestino === miIdEl.textContent) return;

  miSimbolo = "O";
  estadoEl.textContent = "Conectando con la sala...";
  const conexionSaliente = peer.connect(idDestino);
  configurarConexion(conexionSaliente);
});

// 3. Manejo de eventos del canal de datos entre ambos jugadores
function configurarConexion(conexion) {
  conn = conexion;

  conn.on("open", () => {
    btnConectar.disabled = true;
    inputRivalId.disabled = true;
    iniciarPartida();
  });

  // Cuando recibo un mensaje JSON del otro jugador
  conn.on("data", (data) => {
    if (data.tipo === "JUGADA") {
      aplicarJugada(data.index, data.simbolo);
    } else if (data.tipo === "REINICIAR") {
      iniciarPartida();
    }
  });

  conn.on("close", () => {
    juegoActivo = false;
    estadoEl.textContent = "El otro jugador se desconectó.";
  });
}

// 4. Lógica de partida y turnos
function iniciarPartida() {
  tablero = Array(9).fill("");
  turnoActual = "X";
  juegoActivo = true;
  btnReiniciar.hidden = true;

  celdas.forEach((celda) => {
    celda.textContent = "";
    celda.disabled = false;
  });

  actualizarTextoTurno();
}

function actualizarTextoTurno() {
  if (!juegoActivo) return;
  if (turnoActual === miSimbolo) {
    estadoEl.textContent = `Tu turno (${miSimbolo})`;
  } else {
    estadoEl.textContent = `Turno del rival (${turnoActual})...`;
  }
}

celdas.forEach((celda) => {
  celda.addEventListener("click", () => {
    const index = Number(celda.dataset.index);

    // Validaciones locales: partida activa, es mi turno y celda vacía
    if (!juegoActivo || turnoActual !== miSimbolo || tablero[index] !== "") return;

    aplicarJugada(index, miSimbolo);
    // Enviamos la jugada por la red al otro navegador
    conn.send({ tipo: "JUGADA", index, simbolo: miSimbolo });
  });
});

function aplicarJugada(index, simbolo) {
  tablero[index] = simbolo;
  celdas[index].textContent = simbolo;

  if (hayGanador(simbolo)) {
    juegoActivo = false;
    estadoEl.textContent = simbolo === miSimbolo ? "¡Ganaste!" : "Perdiste :(";
    btnReiniciar.hidden = false;
    return;
  }

  if (!tablero.includes("")) {
    juegoActivo = false;
    estadoEl.textContent = "¡Empate!";
    btnReiniciar.hidden = false;
    return;
  }

  turnoActual = turnoActual === "X" ? "O" : "X";
  actualizarTextoTurno();
}

function hayGanador(simbolo) {
  return COMBINACIONES_GANADORAS.some((comb) =>
    comb.every((i) => tablero[i] === simbolo)
  );
}

// Botones auxiliares
btnCopiar.addEventListener("click", () => {
  navigator.clipboard.writeText(miIdEl.textContent);
  btnCopiar.textContent = "¡Copiado!";
  setTimeout(() => (btnCopiar.textContent = "Copiar"), 1500);
});

btnReiniciar.addEventListener("click", () => {
  iniciarPartida();
  conn.send({ tipo: "REINICIAR" });
});

iniciarPeer();