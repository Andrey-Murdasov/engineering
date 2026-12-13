// Модуль водяных знаков: "grid" (сетка), "center" (центр), "badges" (плашки как в Reels), "none" (без знака)
function applyWatermark(ctx, w, h, mode) {
  if (!mode || mode === "none") return;

  const wmText = "Андрей Мурдасов\n- Инженерное бюро Сочи";
  const lines = wmText.split("\n");

  // Находим ширину самой длинной строки
  function getMaxLineWidth() {
    let maxW = 0;
    lines.forEach(function(line) {
      const lineW = ctx.measureText(line).width;
      if (lineW > maxW) maxW = lineW;
    });
    return maxW;
  }

  // Рисуем прямоугольник со скруглёнными углами (как в Reels)
  function drawRoundedBox(x, y, width, height, radius) {
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, width, height, radius);
    } else {
      // Запасной вариант для старых браузеров
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + width - radius, y);
      ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
      ctx.lineTo(x + width, y + height - radius);
      ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
      ctx.lineTo(x + radius, y + height);
      ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Рисуем многострочный текст по центру (x, y)
  function drawMultilineText(x, y, lineHeight) {
    lines.forEach(function(line, index) {
      const offsetY = (index - (lines.length - 1) / 2) * lineHeight;
      ctx.fillText(line, x, y + offsetY);
    });
  }

  if (mode === "badges") {
    // Режим: Полупрозрачные белые плашки со скруглёнными углами (как в Reels)
    const fontSize = Math.max(14, Math.round(w * 0.022));
    const lineHeight = fontSize * 1.25;
    ctx.save();
    ctx.font = "bold " + fontSize + "px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const padX = Math.round(fontSize * 1.0);
    const padY = Math.round(fontSize * 0.6);
    const boxW = getMaxLineWidth() + padX * 2;
    const boxH = (lineHeight * lines.length) + padY * 1.4;
    const radius = Math.round(fontSize * 0.75); // Радиус скругления углов

    const zones = [
      { x: w * 0.28, y: h * 0.22 },
      { x: w * 0.72, y: h * 0.34 },
      { x: w * 0.32, y: h * 0.68 },
      { x: w * 0.70, y: h * 0.80 }
    ];

    zones.forEach(function(z) {
      const jitterX = (Math.random() - 0.5) * (w * 0.08);
      const jitterY = (Math.random() - 0.5) * (h * 0.06);
      const angle = ((Math.random() - 0.5) * 16 * Math.PI) / 180;

      ctx.save();
      ctx.translate(z.x + jitterX, z.y + jitterY);
      ctx.rotate(angle);

      // Полупрозрачная белая плашка со скруглёнными краями
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      drawRoundedBox(-boxW / 2, -boxH / 2, boxW, boxH, radius);

      // Тёмный контрастный текст поверх плашки
      ctx.fillStyle = "rgba(17, 17, 17, 0.45)";
      drawMultilineText(0, 0, lineHeight);
      ctx.restore();
    });

    ctx.restore();
    return;
  }

  if (mode === "center") {
    // Режим: Плашка со скруглёнными углами строго по центру
    const fontSize = Math.max(20, Math.round(w * 0.032));
    const lineHeight = fontSize * 1.25;
    ctx.save();
    ctx.font = "bold " + fontSize + "px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const padX = Math.round(fontSize * 1.1);
    const padY = Math.round(fontSize * 0.65);
    const boxW = getMaxLineWidth() + padX * 2;
    const boxH = (lineHeight * lines.length) + padY * 1.4;
    const radius = Math.round(fontSize * 0.75);

    ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
    drawRoundedBox(w / 2 - boxW / 2, h / 2 - boxH / 2, boxW, boxH, radius);

    ctx.fillStyle = "rgba(17, 17, 17, 0.45)";
    drawMultilineText(w / 2, h / 2, lineHeight);
    ctx.restore();
    return;
  }

  if (mode === "grid") {
    // Режим: Диагональная шахматная сетка по всему фото
    const fontSize = Math.max(16, Math.round(w * 0.026));
    const lineHeight = fontSize * 1.25;
    ctx.save();
    ctx.font = "bold " + fontSize + "px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.translate(w / 2, h / 2);
    ctx.rotate((-25 * Math.PI) / 180);

    const stepX = Math.round(getMaxLineWidth() * 1.45);
    const stepY = Math.round(fontSize * 6.5);
    const diag = Math.ceil(Math.sqrt(w * w + h * h));

    for (let y = -diag; y <= diag; y += stepY) {
      const shiftX = (Math.abs(Math.round(y / stepY)) % 2) * (stepX / 2);
      for (let x = -diag; x <= diag; x += stepX) {
        ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
        drawMultilineText(x + shiftX + 2, y + 2, lineHeight);
        ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
        drawMultilineText(x + shiftX, y, lineHeight);
      }
    }
    ctx.restore();
  }
}
