/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Pictures are drawn onto a canvas here and never leave the device unless the player shares them. */
const PAPER = '#fffdf6', INK = '#2a1a3d', FAINT = '#756a8c';
const font = (size: number, weight = 500) => `${weight} ${size}px 'Grandstander Variable', sans-serif`;

async function drawSvg(g: CanvasRenderingContext2D, svg: SVGSVGElement, x: number, y: number, size: number) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', String(size));
  copy.setAttribute('height', String(size));
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    await new Promise((ok, fail) => { img.onload = ok; img.onerror = fail; img.src = url; });
    g.drawImage(img, x, y, size, size);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function page(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const g = canvas.getContext('2d')!;
  await document.fonts.load("700 72px 'Grandstander Variable'").catch(() => {});
  const blob = () => new Promise<Blob>((ok, fail) => canvas.toBlob(b => (b ? ok(b) : fail(new Error('no image'))), 'image/png'));
  return { g, blob };
}

export async function pictureImage(svg: SVGSVGElement, title: string, line: string): Promise<Blob> {
  const { g, blob } = await page(1080, 1350);
  g.fillStyle = PAPER; g.fillRect(0, 0, 1080, 1350);
  await drawSvg(g, svg, 60, 60, 960);
  g.fillStyle = INK; g.textAlign = 'center';
  g.font = font(72, 700); g.fillText(title, 540, 1140, 960);
  g.font = font(44); g.fillText(line, 540, 1220, 960);
  g.font = font(30); g.fillStyle = FAINT; g.fillText('A simulated baby in Parenthood', 540, 1300, 960);
  return blob();
}

/** Every picture so far, on one sheet. */
export async function wallImage(pictures: { svg: SVGSVGElement; title: string }[], name: string, line: string): Promise<Blob> {
  const across = pictures.length <= 4 ? 2 : pictures.length <= 9 ? 3 : 4;
  const down = Math.ceil(pictures.length / across), card = Math.floor((1080 - 60) / across), tall = Math.round(card * 1.2);
  const height = 250 + down * tall + 90;
  const { g, blob } = await page(1080, height);
  g.fillStyle = '#35306b'; g.fillRect(0, 0, 1080, height);
  g.fillStyle = '#3b3674';
  for (let y = 30; y < height; y += 60) for (let x = (y / 60) % 2 < 1 ? 30 : 60; x < 1080; x += 60) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
  g.textAlign = 'center';
  g.fillStyle = '#ffc861'; g.font = font(88, 700); g.fillText(name, 540, 128, 960);
  g.fillStyle = '#f3effa'; g.font = font(40); g.fillText(line, 540, 196, 960);
  for (let i = 0; i < pictures.length; i++) {
    const row = Math.floor(i / across), inRow = row === down - 1 ? pictures.length - row * across : across;
    const cx = 540 + ((i % across) - (inRow - 1) / 2) * card, cy = 250 + row * tall + tall / 2;
    const w = card - 34, h = tall - 34, art = w - 26;
    g.save();
    g.translate(cx, cy); g.rotate([-0.03, 0.022, -0.014, 0.03][i % 4]);
    g.fillStyle = PAPER; g.fillRect(-w / 2, -h / 2, w, h);
    await drawSvg(g, pictures[i].svg, -art / 2, -h / 2 + 13, art);
    g.fillStyle = INK; g.font = font(Math.round(w / 11), 700);
    g.fillText(pictures[i].title, 0, h / 2 - (h - art - 13) / 2 + w / 32, art);
    g.restore();
  }
  g.fillStyle = '#cac2de'; g.font = font(28); g.fillText('A simulated baby in Parenthood', 540, height - 34, 960);
  return blob();
}

/** Opens the share sheet on phones and downloads elsewhere. Resolves to what to tell the player. */
export async function saveImage(make: () => Promise<Blob>, name: string): Promise<string> {
  try {
    const file = new File([await make()], name, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ files: [file] });
      return '';
    }
    const url = URL.createObjectURL(file), link = document.createElement('a');
    link.href = url; link.download = file.name;
    document.body.append(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return 'Picture saved.';
  } catch (e) {
    return (e as Error)?.name === 'AbortError' ? '' : "The picture couldn't be saved. A screenshot will work too.";
  }
}
