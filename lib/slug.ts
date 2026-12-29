/**
 * URL slug helper — hrvatski dijakritici → ASCII, razmaci → '-'.
 * "Biograd na Moru" → "biograd-na-moru", "Šibenik" → "sibenik".
 */
export function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // makni kombinirajuće znakove (č,ć,š,ž → c,c,s,z)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Normalizacija teksta za pretragu — bez dijakritike, lowercase.
 * Koristi se za usporedbu ključnih riječi zanimanja s tekstom natječaja.
 */
export function normalizeText(input: string | null | undefined): string {
  return (input ?? '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}
