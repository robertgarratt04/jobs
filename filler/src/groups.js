// Parent groups and their brand families. A question about the group or any of its brands
// ("Are you employed by LVMH or any of its Maisons?" on a Louis Vuitton form) is a question about
// "the company". Only distinctive names: a generic word would match ordinary questions.
const GROUPS = [
  ['LVMH', 'Moët Hennessy Louis Vuitton', 'Louis Vuitton', 'Christian Dior', 'Dior', 'Fendi', 'Celine', 'Loewe',
    'Givenchy', 'Kenzo', 'Berluti', 'Loro Piana', 'Rimowa', 'Marc Jacobs', 'Bulgari', 'Bvlgari', 'Tiffany & Co', 'Tiffany',
    'TAG Heuer', 'Hublot', 'Chaumet', 'Sephora', 'Guerlain', 'Parfums Christian Dior', 'Moët & Chandon',
    'Moët Hennessy', 'Hennessy', 'Dom Pérignon', 'Veuve Clicquot', 'Krug', 'Ruinart', 'Le Bon Marché', 'La Samaritaine', 'DFS'],
  ['Kering', 'Gucci', 'Yves Saint Laurent', 'Saint Laurent', 'Bottega Veneta', 'Balenciaga', 'Alexander McQueen', 'Brioni',
    'Boucheron', 'Pomellato', 'Qeelin', 'Kering Eyewear', 'Kering Beauté'],
  ['Richemont', 'Compagnie Financière Richemont', 'Cartier', 'Van Cleef & Arpels', 'Buccellati', 'Vacheron Constantin',
    'Jaeger-LeCoultre', 'IWC Schaffhausen', 'IWC', 'Panerai', 'Piaget', 'A. Lange & Söhne', 'Montblanc', 'Chloé', 'Dunhill',
    'Peter Millar', 'Yoox Net-a-Porter'],
  ['Prada Group', 'Prada', 'Miu Miu', 'Church\'s', 'Car Shoe', 'Marchesi 1824'],
  ['Capri Holdings', 'Versace', 'Michael Kors', 'Jimmy Choo'],
  ['Tapestry', 'Coach Inc', 'Kate Spade', 'Stuart Weitzman'],
  ['OTB', 'Diesel', 'Maison Margiela', 'Marni', 'Jil Sander', 'Viktor&Rolf'],
  ['Puig', 'Carolina Herrera', 'Paco Rabanne', 'Rabanne', 'Jean Paul Gaultier', 'Nina Ricci', 'Charlotte Tilbury', 'Byredo'],
  ['L\'Oréal', 'L\'Oréal Groupe', 'Lancôme', 'Kiehl\'s', 'Maybelline', 'Garnier', 'La Roche-Posay', 'CeraVe',
    'Yves Saint Laurent Beauté', 'Armani Beauty', 'Aesop'],
  ['EssilorLuxottica', 'Essilor', 'Luxottica', 'Ray-Ban', 'Oakley'],
];

const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9&']+/g, ' ').trim();

// Every name that means "the company" for this company: itself, its group and the group's brands.
// Longest first, so "Louis Vuitton" is replaced before "Louis".
export function companyNames(company) {
  const c = norm(company);
  if (c.length < 2) return [];
  const g = GROUPS.find(names => names.some(n => norm(n) === c));
  return [...new Set([company, ...(g || [])])].sort((a, b) => b.length - a.length);
}
