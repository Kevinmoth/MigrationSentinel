"use strict";

// Entrada del título con SplitType (división) y anime.js (coreografía).
// El texto se divide una sola vez: cada repetición lanza una línea de tiempo
// nueva sin tocar el DOM. Primero las letras suben desde una máscara con un
// muelle; después el acento pulsa y una banda de luz recorre la palabra.
(function () {
  const titulo = document.querySelector(".marca-titulo");
  if (!titulo || typeof SplitType === "undefined" ||
      typeof anime === "undefined") return;
  const reducir = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reducir.matches) return;

  const acento = titulo.querySelector(".marca-acento");
  const texto = titulo.textContent || "";
  const desde = acento ? texto.lastIndexOf(acento.textContent || "") : -1;

  const INTERVALO = 12000;   // cada cuánto vuelve a entrar sola
  const BRILLO_BAJO = "drop-shadow(0 0 10px rgba(234, 88, 12, .18))";
  const BRILLO_ALTO = "drop-shadow(0 0 20px rgba(251, 146, 60, .55))";

  let temporizador = 0;
  let linea = null;
  let barrido = null;
  let chars = [];
  let acentos = [];

  // Escribir en la ficha no debe convivir con el título moviéndose cada poco.
  const escribiendo = () => {
    const el = document.activeElement;
    return !!el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
  };

  const quitarBrillo = () => {
    document.querySelectorAll(".marca-titulo-brillo").forEach((n) => n.remove());
  };

  // Banda de luz sobre las letras ya quietas. La copia usa el texto plano del
  // título: tiene las mismas métricas que las letras divididas, así que el
  // degradado recorre la palabra entera en vez de repetirse letra a letra.
  const barrer = () => {
    if (barrido) { barrido.cancel(); barrido = null; }
    quitarBrillo();
    const copia = document.createElement("span");
    copia.className = "marca-titulo-brillo";
    copia.textContent = texto;
    copia.setAttribute("aria-hidden", "true");
    titulo.appendChild(copia);
    barrido = anime.animate(copia, {
      backgroundPosition: ["160% 0", "-80% 0"],
      duration: 950,
      ease: "inOut(2)",
      onComplete: () => { copia.remove(); barrido = null; },
    });
    titulo.dispatchEvent(new CustomEvent("animacion-titulo-brillo", {
      detail: { barrido },
    }));
  };

  const reproducir = () => {
    if (linea) linea.cancel();
    if (barrido) { barrido.cancel(); barrido = null; }
    quitarBrillo();
    // Estado de partida antes de que arranque la línea de tiempo, para que no
    // se vea un fotograma con las letras ya colocadas.
    anime.set(chars, {
      y: "112%",
      rotateX: -55,
      scaleY: .86,
      opacity: 0,
      clipPath: "inset(100% 0 0 0)",
    });

    linea = anime.createTimeline({ defaults: { ease: "out(4)" } })
      .add(chars, {
        y: ["112%", "0%"],
        rotateX: [-55, 0],
        scaleY: [.86, 1],
        opacity: [0, 1],
        clipPath: ["inset(100% 0 0 0)", "inset(0% 0 0 0)"],
        duration: 900,
        ease: anime.spring({ mass: 1, stiffness: 120, damping: 16 }),
        delay: anime.stagger(17),
      }, 0)
      .add(acentos, {
        filter: [BRILLO_BAJO, BRILLO_ALTO],
        duration: 380,
        ease: "inOut(2)",
      }, 700)
      .add(acentos, {
        filter: BRILLO_BAJO,
        duration: 700,
        ease: "out(2)",
      }, 1080)
      .call(barrer, 900);

    titulo.dispatchEvent(new CustomEvent("animacion-titulo", { detail: { linea } }));
  };

  const programar = () => {
    clearTimeout(temporizador);
    temporizador = window.setTimeout(() => {
      if (!document.hidden && !escribiendo()) reproducir();
      programar();
    }, INTERVALO);
  };

  const empezar = () => {
    const split = new SplitType(titulo, { types: "chars", tagName: "span" });
    chars = split.chars;
    chars.forEach((caracter, i) => {
      caracter.style.setProperty("--i", i);
      if (desde >= 0 && i >= desde) caracter.classList.add("char-acento");
    });
    acentos = chars.filter((c) => c.classList.contains("char-acento"));
    // El nombre accesible no depende de los spans que crea la librería.
    titulo.setAttribute("aria-label", texto);
    reproducir();
    programar();
  };

  // Con la fuente display ya cargada, las letras se miden igual que al pintar.
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(empezar).catch(empezar);
  } else {
    empezar();
  }

  // Al volver a la pestaña se termina lo que hubiera a medias y se da un ciclo
  // completo antes de repetir.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearTimeout(temporizador);
      if (linea) linea.pause();
      if (barrido) barrido.pause();
    } else {
      if (linea) linea.play();
      if (barrido) barrido.play();
      programar();
    }
  });
})();
