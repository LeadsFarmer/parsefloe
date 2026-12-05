// Shared by the browser and the local MCP release.
export const OCR_LANGUAGES=Object.freeze([
  {
    "code": "eng",
    "label": "English",
    "native": "English"
  },
  {
    "code": "fra",
    "label": "French",
    "native": "Français"
  },
  {
    "code": "spa",
    "label": "Spanish",
    "native": "Español"
  },
  {
    "code": "deu",
    "label": "German",
    "native": "Deutsch"
  },
  {
    "code": "ita",
    "label": "Italian",
    "native": "Italiano"
  },
  {
    "code": "por",
    "label": "Portuguese",
    "native": "Português"
  },
  {
    "code": "nld",
    "label": "Dutch",
    "native": "Nederlands"
  },
  {
    "code": "pol",
    "label": "Polish",
    "native": "Polski"
  },
  {
    "code": "tur",
    "label": "Turkish",
    "native": "Türkçe"
  },
  {
    "code": "ara",
    "label": "Arabic",
    "native": "العربية"
  },
  {
    "code": "rus",
    "label": "Russian",
    "native": "Русский"
  },
  {
    "code": "ukr",
    "label": "Ukrainian",
    "native": "Українська"
  },
  {
    "code": "hin",
    "label": "Hindi",
    "native": "हिन्दी"
  },
  {
    "code": "chi_sim",
    "label": "Chinese (Simplified)",
    "native": "简体中文"
  },
  {
    "code": "chi_tra",
    "label": "Chinese (Traditional)",
    "native": "繁體中文"
  },
  {
    "code": "jpn",
    "label": "Japanese",
    "native": "日本語"
  },
  {
    "code": "kor",
    "label": "Korean",
    "native": "한국어"
  }
].map(Object.freeze));
export const OCR_CODES=Object.freeze(OCR_LANGUAGES.map(x=>x.code));
export const MAX_OCR_LANGUAGES=2;
export function isOcrLanguage(value){
  if(typeof value!=='string'||value.length>31)return false;
  const parts=value.split('+');
  return parts.length>=1&&parts.length<=MAX_OCR_LANGUAGES&&new Set(parts).size===parts.length&&parts.every(x=>OCR_CODES.includes(x));
}
export function normalizeOcrLanguage(value='eng'){
  if(!isOcrLanguage(value))throw Error('Unsupported OCR language or combination. Choose one or two distinct supported language codes.');
  return value;
}
