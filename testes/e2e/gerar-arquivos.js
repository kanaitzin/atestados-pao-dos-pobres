// Gera os arquivos grandes de teste (não vão para o git): foto de celular de ~15 MB e PDF de 6 MB.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { SAIDA } = require('./comum');

(async () => {
  const foto = path.join(SAIDA, 'foto-grande.jpg');
  if (!fs.existsSync(foto)) {
    const b = await chromium.launch();
    const p = await b.newPage();
    // Folha pautada com ruído (como foto de celular), 4000 x 3000, qualidade máxima
    const dados = await p.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 4000; c.height = 3000;
      const g = c.getContext('2d');
      const img = g.createImageData(c.width, c.height);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = 235 + Math.random() * 20;
        img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v - 8; img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      g.fillStyle = '#003262'; g.fillRect(150, 150, 3700, 120);
      g.strokeStyle = '#9aa7b8'; g.lineWidth = 4;
      for (let y = 400; y < 2900; y += 90) { g.beginPath(); g.moveTo(150, y); g.lineTo(3850, y); g.stroke(); }
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 1));
      return Array.from(new Uint8Array(await blob.arrayBuffer()));
    });
    fs.writeFileSync(foto, Buffer.from(dados));
    await b.close();
  }
  const pdf = path.join(SAIDA, 'grande.pdf');
  if (!fs.existsSync(pdf)) {
    const cabecalho = Buffer.from('%PDF-1.4\n% arquivo de teste grande\n');
    fs.writeFileSync(pdf, Buffer.concat([cabecalho, require('crypto').randomBytes(6 * 1024 * 1024 - cabecalho.length + 9)]));
  }
  for (const f of [foto, pdf]) console.log(path.basename(f), (fs.statSync(f).size / 1024 / 1024).toFixed(1), 'MB');
})();
