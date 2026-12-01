"use strict";

// Entrada del título con SplitType: divide «MigrationSentinel» en letras y las
// hace subir escalonadas. La clase del acento se reparte por letra para que el
// degradado naranja siga funcionando después de dividir el texto.
(function () {
  const titulo = document.querySelector(".marca-titulo");
  if (!titulo || typeof SplitType === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const acento = titulo.querySelector(".marca-acento");
  const texto = titulo.textContent || "";
  const desde = acento ? texto.lastIndexOf(acento.textContent || "") : -1;

  const empezar = () => {
    const split = new SplitType(titulo, { types: "chars", tagName: "span" });
    split.chars.forEach((caracter, i) => {
      caracter.style.setProperty("--i", i);
      if (desde >= 0 && i >= desde) caracter.classList.add("char-acento");
    });
    // El nombre accesible no depende de los spans que crea la librería.
    titulo.setAttribute("aria-label", texto);
    titulo.classList.add("animar-titulo");
  };

  // Con la fuente display ya cargada, las letras se miden igual que al pintar.
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(empezar).catch(empezar);
  } else {
    empezar();
  }
})();
