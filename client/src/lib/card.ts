// Draws the Animal ID: a white photo frame, the portrait in the middle, the animal on the
// bottom left and the person's name signed on the bottom right. One canvas is both what is
// shown and what is downloaded, so they can never differ.

export const CARD = {
  width: 1200,
  border: 60,
  photoWidth: 1080,
  photoHeight: 1440,
  strip: 230,
} as const;

export const CARD_HEIGHT = CARD.border + CARD.photoHeight + CARD.strip;

export interface CardContent {
  portraitUrl: string;
  nickname: string;
  /** The small heading above the name: "ANIMAL ID", "DOG ID" or "CAT ID". */
  label: string;
  animalName: string;
  title: string;
}

export const CARD_LABELS = { animal: "ANIMAL ID", dog: "DOG ID", cat: "CAT ID" } as const;

const loadImage = (url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The portrait could not be drawn."));
    image.src = url;
  });

/** Shrinks text until it fits `maxWidth`, so a long nickname never runs off the card. */
export function fitFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  family: string,
  size: number,
  maxWidth: number,
  min = 40,
): number {
  let current = size;
  ctx.font = `${current}px ${family}`;
  while (ctx.measureText(text).width > maxWidth && current > min) {
    current -= 2;
    ctx.font = `${current}px ${family}`;
  }
  return current;
}

export async function renderCard(content: CardContent): Promise<HTMLCanvasElement> {
  // Canvas text needs the fonts loaded before it is drawn.
  await Promise.all([
    document.fonts.load('96px "Caveat Variable"', content.nickname),
    document.fonts.load('40px "Fredoka Variable"', content.animalName),
    document.fonts.load('28px "Nunito Variable"', content.title),
  ]);
  const portrait = await loadImage(content.portraitUrl);

  const canvas = document.createElement("canvas");
  canvas.width = CARD.width;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser can’t draw the card.");

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // The portrait, cropped to fill the frame.
  const { border, photoWidth, photoHeight } = CARD;
  const scale = Math.max(photoWidth / portrait.width, photoHeight / portrait.height);
  const drawWidth = portrait.width * scale;
  const drawHeight = portrait.height * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(border, border, photoWidth, photoHeight);
  ctx.clip();
  ctx.drawImage(
    portrait,
    border + (photoWidth - drawWidth) / 2,
    border + (photoHeight - drawHeight) / 2,
    drawWidth,
    drawHeight,
  );
  ctx.restore();
  // A hairline around the picture, as on a printed photo.
  ctx.strokeStyle = "rgba(124, 45, 18, 0.18)";
  ctx.lineWidth = 2;
  ctx.strokeRect(border, border, photoWidth, photoHeight);

  const stripTop = border + photoHeight;
  const left = border + 8;
  const right = CARD.width - border - 8;

  // Bottom left: what the person is.
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#C2410C";
  ctx.font = '700 28px "Nunito Variable", sans-serif';
  ctx.letterSpacing = "6px";
  ctx.fillText(content.label, left, stripTop + 78);
  ctx.letterSpacing = "0px";
  ctx.fillStyle = "#7C2D12";
  const nameSize = fitFont(ctx, content.animalName, '"Fredoka Variable", sans-serif', 66, 440);
  ctx.font = `${nameSize}px "Fredoka Variable", sans-serif`;
  ctx.fillText(content.animalName, left, stripTop + 78 + nameSize * 0.95);
  ctx.fillStyle = "#9A3412";
  fitFont(ctx, content.title, '"Nunito Variable", sans-serif', 36, 440, 22);
  ctx.fillText(content.title, left, stripTop + 78 + nameSize * 0.95 + 50);

  // Bottom right: the signature, with a hand-drawn underline.
  ctx.fillStyle = "#1E3A8A";
  const signMax = 480;
  const signSize = fitFont(ctx, content.nickname, '"Caveat Variable", cursive', 118, signMax, 56);
  ctx.font = `${signSize}px "Caveat Variable", cursive`;
  ctx.textAlign = "right";
  const baseline = stripTop + 150;
  ctx.save();
  ctx.translate(right, baseline);
  ctx.rotate(-0.04);
  ctx.fillText(content.nickname, 0, 0);
  const width = ctx.measureText(content.nickname).width;
  ctx.restore();
  ctx.strokeStyle = "#1E3A8A";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  const lineY = baseline + 22;
  ctx.moveTo(right - width - 8, lineY + 4);
  ctx.bezierCurveTo(right - width * 0.6, lineY - 10, right - width * 0.3, lineY + 14, right, lineY - 6);
  ctx.stroke();
  ctx.textAlign = "left";
  return canvas;
}

export const toBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not save."))), "image/png"),
  );

/** A safe file name from a nickname: letters and digits only. */
export function fileName(nickname: string, kind: keyof typeof CARD_LABELS = "animal"): string {
  const slug = nickname.normalize("NFKD").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${kind}-id-${slug.toLowerCase() || "me"}.png`;
}
