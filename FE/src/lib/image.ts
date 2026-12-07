/** Nén ảnh phía trình duyệt trước khi tải lên (WebP ≤ 300 KB, cạnh dài ≤ 1200 px — mục 18.3, 27.5) */
export async function compressImage(file: File, maxSide = 1200, quality = 0.8): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Chỉ nhận ảnh JPG, PNG hoặc WebP');
  if (file.size > 8 * 1024 * 1024) throw new Error('Ảnh quá 8 MB');
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  let q = quality;
  let out = canvas.toDataURL('image/webp', q);
  while (out.length * 0.75 > 300 * 1024 && q > 0.4) {
    q -= 0.1;
    out = canvas.toDataURL('image/webp', q);
  }
  return out;
}
