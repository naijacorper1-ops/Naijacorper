// Shrinks a photo in the browser before upload: at most `max` pixels on the
// longest side, saved as JPEG. Profile and group pictures are cropped to a
// square by the backend anyway, so a big phone photo only slows the upload
// (and can go over the 5 MB limit). Files that are already small, or that the
// browser can't decode, are sent unchanged.
export async function shrinkImage(file, { max = 1024, quality = 0.88 } = {}) {
  if (!file?.type?.startsWith('image/')) return file
  try {
    const bitmap = await loadImage(file)
    const { width, height } = bitmap
    const scale = Math.min(1, max / Math.max(width, height))
    if (scale === 1 && file.size <= 1024 * 1024) return file
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#ffffff' // transparent PNGs become white, not black
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (!blob) return file
    const name = file.name.replace(/\.[^.]+$/, '') + '.jpg'
    return new File([blob], name, { type: 'image/jpeg' })
  } catch {
    return file
  }
}

function loadImage(file) {
  if (typeof createImageBitmap === 'function') return createImageBitmap(file)
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e) }
    img.src = url
  })
}

export const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp']
