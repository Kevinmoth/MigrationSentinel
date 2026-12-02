"use strict";

// Entrada del título con SplitType. Se divide una sola vez; las repeticiones
// reinician las animaciones CSS sin volver a partir el texto. La clase del
// acento se reparte por letra para que el degradado naranja siga funcionando.
(function () {
  const titulo = document.querySelector(".marca-titulo");
  if (!titulo || typeof SplitType === "undefined") return;
  const reducir = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reducir.matches) return;

  const acento = titulo.querySelector(".marca-acento");
  const texto = titulo.textContent || "";
  const desde = acento ? texto.lastIndexOf(acento.textContent || "") : -1;

  const INTERVALO = 12000;   // cada cuánto vuelve a entrar sola
  let temporizador = 0;

  // Escribir en la ficha no debe convivir con el título moviéndose cada poco.
  const escribiendo = () => {
    const el = document.activeElement;
    return !!el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
  };

  const reproducir = () => {
    titulo.classList.remove("animar-titulo");
    void titulo.offsetWidth;             // reinicia las animaciones CSS
    titulo.classList.add("animar-titulo");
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
    split.chars.forEach((caracter, i) => {
      caracter.style.setProperty("--i", i);
      if (desde >= 0 && i >= desde) caracter.classList.add("char-acento");
    });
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

  // Al volver a la pestaña se da un ciclo completo antes de repetir.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearTimeout(temporizador);
    else programar();
  });
})();
