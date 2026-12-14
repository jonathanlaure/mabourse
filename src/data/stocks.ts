export type MarketIndex = 'CAC40' | 'NASDAQ';

export interface StockItem {
  symbol: string;
  ticker: string;
  name: string;
  market: MarketIndex;
  sector: string;
  currency: '€' | '$';
  refPrice: number;
}

export const CAC40_STOCKS: StockItem[] = [
  { symbol: 'AC.PA', ticker: 'AC', name: 'Accor', market: 'CAC40', sector: 'Hôtellerie', currency: '€', refPrice: 44.8 },
  { symbol: 'AI.PA', ticker: 'AI', name: 'Air Liquide', market: 'CAC40', sector: 'Chimie', currency: '€', refPrice: 174.2 },
  { symbol: 'AIR.PA', ticker: 'AIR', name: 'Airbus', market: 'CAC40', sector: 'Aéronautique', currency: '€', refPrice: 158.5 },
  { symbol: 'MT.AS', ticker: 'MT', name: 'ArcelorMittal', market: 'CAC40', sector: 'Sidérurgie', currency: '€', refPrice: 24.9 },
  { symbol: 'CS.PA', ticker: 'CS', name: 'AXA', market: 'CAC40', sector: 'Assurance', currency: '€', refPrice: 37.4 },
  { symbol: 'BNP.PA', ticker: 'BNP', name: 'BNP Paribas', market: 'CAC40', sector: 'Banque', currency: '€', refPrice: 68.1 },
  { symbol: 'EN.PA', ticker: 'EN', name: 'Bouygues', market: 'CAC40', sector: 'Construction', currency: '€', refPrice: 31.6 },
  { symbol: 'BVI.PA', ticker: 'BVI', name: 'Bureau Veritas', market: 'CAC40', sector: 'Services', currency: '€', refPrice: 29.4 },
  { symbol: 'CAP.PA', ticker: 'CAP', name: 'Capgemini', market: 'CAC40', sector: 'Tech / IT', currency: '€', refPrice: 162.0 },
  { symbol: 'CA.PA', ticker: 'CA', name: 'Carrefour', market: 'CAC40', sector: 'Distribution', currency: '€', refPrice: 14.3 },
  { symbol: 'ACA.PA', ticker: 'ACA', name: 'Crédit Agricole', market: 'CAC40', sector: 'Banque', currency: '€', refPrice: 14.9 },
  { symbol: 'BN.PA', ticker: 'BN', name: 'Danone', market: 'CAC40', sector: 'Agroalimentaire', currency: '€', refPrice: 67.5 },
  { symbol: 'DSY.PA', ticker: 'DSY', name: 'Dassault Systèmes', market: 'CAC40', sector: 'Logiciels', currency: '€', refPrice: 36.8 },
  { symbol: 'EDEN.PA', ticker: 'EDEN', name: 'Edenred', market: 'CAC40', sector: 'Services', currency: '€', refPrice: 33.2 },
  { symbol: 'ENGI.PA', ticker: 'ENGI', name: 'Engie', market: 'CAC40', sector: 'Énergie', currency: '€', refPrice: 16.4 },
  { symbol: 'EL.PA', ticker: 'EL', name: 'EssilorLuxottica', market: 'CAC40', sector: 'Optique', currency: '€', refPrice: 248.5 },
  { symbol: 'ERF.PA', ticker: 'ERF', name: 'Eurofins Scientific', market: 'CAC40', sector: 'Santé', currency: '€', refPrice: 51.2 },
  { symbol: 'RMS.PA', ticker: 'RMS', name: 'Hermès International', market: 'CAC40', sector: 'Luxe', currency: '€', refPrice: 2410.0 },
  { symbol: 'KER.PA', ticker: 'KER', name: 'Kering', market: 'CAC40', sector: 'Luxe', currency: '€', refPrice: 245.0 },
  { symbol: 'LR.PA', ticker: 'LR', name: 'Legrand', market: 'CAC40', sector: 'Industrie', currency: '€', refPrice: 102.4 },
  { symbol: 'OR.PA', ticker: 'OR', name: "L'Oréal", market: 'CAC40', sector: 'Cosmétiques', currency: '€', refPrice: 358.0 },
  { symbol: 'MC.PA', ticker: 'MC', name: 'LVMH', market: 'CAC40', sector: 'Luxe', currency: '€', refPrice: 672.5 },
  { symbol: 'ML.PA', ticker: 'ML', name: 'Michelin', market: 'CAC40', sector: 'Automobile', currency: '€', refPrice: 32.9 },
  { symbol: 'ORA.PA', ticker: 'ORA', name: 'Orange', market: 'CAC40', sector: 'Télécoms', currency: '€', refPrice: 10.6 },
  { symbol: 'RI.PA', ticker: 'RI', name: 'Pernod Ricard', market: 'CAC40', sector: 'Spiritueux', currency: '€', refPrice: 108.5 },
  { symbol: 'PUB.PA', ticker: 'PUB', name: 'Publicis Groupe', market: 'CAC40', sector: 'Médias', currency: '€', refPrice: 103.8 },
  { symbol: 'RNO.PA', ticker: 'RNO', name: 'Renault', market: 'CAC40', sector: 'Automobile', currency: '€', refPrice: 48.2 },
  { symbol: 'SAF.PA', ticker: 'SAF', name: 'Safran', market: 'CAC40', sector: 'Aéronautique', currency: '€', refPrice: 232.0 },
  { symbol: 'SGO.PA', ticker: 'SGO', name: 'Saint-Gobain', market: 'CAC40', sector: 'Matériaux', currency: '€', refPrice: 89.6 },
  { symbol: 'SAN.PA', ticker: 'SAN', name: 'Sanofi', market: 'CAC40', sector: 'Santé', currency: '€', refPrice: 98.4 },
  { symbol: 'SU.PA', ticker: 'SU', name: 'Schneider Electric', market: 'CAC40', sector: 'Énergie / Tech', currency: '€', refPrice: 241.0 },
  { symbol: 'GLE.PA', ticker: 'GLE', name: 'Société Générale', market: 'CAC40', sector: 'Banque', currency: '€', refPrice: 34.5 },
  { symbol: 'STLAP.PA', ticker: 'STLAP', name: 'Stellantis', market: 'CAC40', sector: 'Automobile', currency: '€', refPrice: 12.8 },
  { symbol: 'STMPA.PA', ticker: 'STMPA', name: 'STMicroelectronics', market: 'CAC40', sector: 'Semi-conducteurs', currency: '€', refPrice: 25.4 },
  { symbol: 'TEP.PA', ticker: 'TEP', name: 'Teleperformance', market: 'CAC40', sector: 'Services', currency: '€', refPrice: 92.1 },
  { symbol: 'HO.PA', ticker: 'HO', name: 'Thales', market: 'CAC40', sector: 'Défense', currency: '€', refPrice: 162.5 },
  { symbol: 'TTE.PA', ticker: 'TTE', name: 'TotalEnergies', market: 'CAC40', sector: 'Énergie', currency: '€', refPrice: 56.8 },
  { symbol: 'URW.PA', ticker: 'URW', name: 'Unibail-Rodamco-Westfield', market: 'CAC40', sector: 'Immobilier', currency: '€', refPrice: 77.3 },
  { symbol: 'VIE.PA', ticker: 'VIE', name: 'Veolia Environnement', market: 'CAC40', sector: 'Environnement', currency: '€', refPrice: 29.1 },
  { symbol: 'DG.PA', ticker: 'DG', name: 'Vinci', market: 'CAC40', sector: 'Construction', currency: '€', refPrice: 105.7 },
];

export const NASDAQ_STOCKS: StockItem[] = [
  { symbol: 'AAPL', ticker: 'AAPL', name: 'Apple', market: 'NASDAQ', sector: 'Tech', currency: '$', refPrice: 234.5 },
  { symbol: 'MSFT', ticker: 'MSFT', name: 'Microsoft', market: 'NASDAQ', sector: 'Tech', currency: '$', refPrice: 432.0 },
  { symbol: 'NVDA', ticker: 'NVDA', name: 'NVIDIA', market: 'NASDAQ', sector: 'Semi-conducteurs', currency: '$', refPrice: 138.2 },
  { symbol: 'AMZN', ticker: 'AMZN', name: 'Amazon', market: 'NASDAQ', sector: 'E-commerce / Cloud', currency: '$', refPrice: 215.4 },
  { symbol: 'GOOGL', ticker: 'GOOGL', name: 'Alphabet (Google)', market: 'NASDAQ', sector: 'Tech', currency: '$', refPrice: 184.6 },
  { symbol: 'META', ticker: 'META', name: 'Meta Platforms', market: 'NASDAQ', sector: 'Réseaux sociaux', currency: '$', refPrice: 608.0 },
  { symbol: 'TSLA', ticker: 'TSLA', name: 'Tesla', market: 'NASDAQ', sector: 'Automobile / IA', currency: '$', refPrice: 352.0 },
  { symbol: 'AVGO', ticker: 'AVGO', name: 'Broadcom', market: 'NASDAQ', sector: 'Semi-conducteurs', currency: '$', refPrice: 179.5 },
  { symbol: 'AMD', ticker: 'AMD', name: 'AMD', market: 'NASDAQ', sector: 'Semi-conducteurs', currency: '$', refPrice: 141.8 },
  { symbol: 'NFLX', ticker: 'NFLX', name: 'Netflix', market: 'NASDAQ', sector: 'Streaming', currency: '$', refPrice: 895.0 },
];

export const ALL_STOCKS: StockItem[] = [...CAC40_STOCKS, ...NASDAQ_STOCKS];
