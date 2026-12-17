export function cleanWord(value) {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 42);
}

export function normalizeWord(value) {
  return String(value ?? "").toLocaleLowerCase("es")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ").trim().replace(/\s+/g, " ");
}

export function validateWord(value) {
  const word = cleanWord(value);
  const tokens = word.match(/\p{L}+/gu) || [];
  if (!tokens.length) return { valid: false, reason: "Escribe una palabra con letras." };
  if (tokens.length > 3) return { valid: false, reason: "Máximo tres palabras por propuesta." };
  if (tokens.some((token) => Array.from(token).length < 2)) {
    return { valid: false, reason: "Cada palabra debe tener al menos dos letras." };
  }
  return { valid: true, word };
}
