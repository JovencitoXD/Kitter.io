// Kitter Word Bank: metadata y selección inspiradas en los bancos de juegos de dibujo.
import { normalizeWord, validateWord } from "./word-rules.js";
const CATEGORY_RULES = [
  ["animales", /gato|perro|pez|ave|p[aá]jaro|insecto|mam[ií]fero|reptil|anfibio|mariposa|tibur[oó]n|ballena|le[oó]n|tigre|caballo|vaca|oveja|cerdo|oso|lobo|zorro|elefante|jirafa|mono|serpiente|rana|pulpo|delf[ií]n|canguro|koala|ping[uü]ino|[aá]guila|b[uú]ho|ara[nñ]a|abeja|hormiga/i],
  ["comida", /comida|alimento|fruta|verdura|pizza|hamburguesa|pan|queso|arroz|pasta|chocolate|helado|pastel|galleta|cocina|bebida|caf[eé]|leche|zumo|sopa|ensalada|caramelo|bocadillo/i],
  ["objetos", /objeto|herramienta|mueble|ropa|calzado|tel[eé]fono|ordenador|teclado|rat[oó]n|pantalla|c[aá]mara|reloj|mochila|paraguas|l[aá]mpara|silla|mesa|sof[aá]|cama|puerta|ventana|llave|martillo|pincel|l[aá]piz/i],
  ["transporte", /veh[ií]culo|transporte|coche|autom[oó]vil|bicicleta|moto|avi[oó]n|helic[oó]ptero|tren|barco|autob[uú]s|cam[ií]on|taxi|cohete|submarino|patinete|tranv[ií]a/i],
  ["lugares", /lugar|edificio|casa|castillo|iglesia|hospital|escuela|tienda|estadio|rascacielos|puente|faro|ciudad|pueblo|pa[ií]s|playa|monta[nñ]a|bosque|desierto|isla|cueva|volc[aá]n|r[ií]o|lago|oc[eé]ano/i],
  ["naturaleza", /naturaleza|planta|[aá]rbol|flor|hoja|cactus|seta|bamb[uú]|palmera|clima|lluvia|nieve|viento|trueno|rayo|tormenta|nube|sol|luna|estrella|planeta|cometa|arco[ií]ris|glaciar|cascada/i],
  ["deportes", /deporte|f[uú]tbol|baloncesto|tenis|surf|esqu[ií]|patinaje|ajedrez|baile|carrera|escalada|nataci[oó]n|gimnasia|boxeo|atletismo/i],
  ["personajes", /persona|profesi[oó]n|astronauta|pirata|payaso|mago|bombero|detective|robot|vampiro|fantasma|superh[eé]roe|rey|reina|princesa|caballero|cient[ií]fico|m[eé]dico|profesor/i],
  ["tecnologia", /internet|web|software|hardware|programa|aplicaci[oó]n|app|digital|c[oó]digo|servidor|red|wifi| videojuego|videojuego|consola|ordenador|computadora|inteligencia artificial|algoritmo|base de datos|nube|streaming|pixel|memoria|procesador/i],
  ["cultura", /m[uú]sica|instrumento|guitarra|piano|tambor|pel[ií]cula|cine|libro|arte|pintura|escultura|teatro|museo|historia|mitolog[ií]a|idioma|bandera|fiesta|tradici[oó]n/i]
];

const ABSTRACT_WORDS = /idea|concepto|emoci[oó]n|sentimiento|justicia|libertad|democracia|econom[ií]a|filosof[ií]a|teor[ií]a|estrategia|memoria|energ[ií]a|gravedad|tiempo|espacio|identidad|conciencia|paradoja|probabilidad/i;
const RARE_LETTERS = /[kqwxyz]/gi;

function getCategory(word) {
  for (const [category, pattern] of CATEGORY_RULES) {
    if (pattern.test(word)) return category;
  }
  return "variado";
}

function getDifficulty(word) {
  const normalized = word.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const letters = Array.from(normalized.replace(/[^a-z]/g, ""));
  const tokens = word.trim().split(/\s+/).length;
  const rare = (normalized.match(RARE_LETTERS) || []).length;
  const lengthScore = Math.min(1, letters.length / 22);
  const phraseScore = Math.min(1, (tokens - 1) / 3);
  const abstractScore = ABSTRACT_WORDS.test(word) ? 0.24 : 0;
  const rareScore = Math.min(0.18, rare * 0.045);
  return Math.round(Math.min(1, 0.08 + lengthScore * 0.42 + phraseScore * 0.22 + abstractScore + rareScore) * 100) / 100;
}

export function createWordBank(words) {
  const seen = new Set();
  return words
    .filter((word) => {
      if (typeof word !== "string" || !validateWord(word).valid) return false;
      const key = normalizeWord(word);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((word, index) => ({
      id: index + 1,
      word,
      category: getCategory(word),
      difficulty: getDifficulty(word),
      length: Array.from(word.replace(/\s/g, "")).length,
      wordCount: word.trim().split(/\s+/).length
    }));
}

export function selectWord(bank, excludedWords, targetDifficulty = 0.5, excludedCategories = new Set()) {
  const available = bank.filter((entry) => !excludedWords.has(
    entry.word.toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").trim().replace(/\s+/g, " ")
  ));
  if (!available.length) return null;

  const freshCategory = available.filter((entry) => !excludedCategories.has(entry.category));
  const pool = freshCategory.length ? freshCategory : available;
  const band = pool.filter((entry) => Math.abs(entry.difficulty - targetDifficulty) <= 0.22);
  const candidates = (band.length ? band : pool)
    .map((entry) => ({ entry, score: Math.abs(entry.difficulty - targetDifficulty) + Math.random() * 0.32 }))
    .sort((a, b) => a.score - b.score);

  return candidates[0]?.entry || null;
}
