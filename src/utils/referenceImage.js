// Reads a picked image file and returns a downscaled JPEG data URL (for use as a reference
// attachment, e.g. the supplier's invoice). Keeps stored records small.
export function readReferenceImage(file, maxSide = 1400, quality = 0.8) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) return reject(new Error('กรุณาเลือกไฟล์รูปภาพ'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('เปิดรูปภาพไม่ได้'));
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({
          name: file.name,
          type: 'image/jpeg',
          width: canvas.width,
          height: canvas.height,
          dataUrl: canvas.toDataURL('image/jpeg', quality),
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
