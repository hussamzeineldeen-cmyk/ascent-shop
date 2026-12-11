export interface FootballTeamKit {
  id: string;
  name: string;
  kind: 'country' | 'club';
  primaryHex: string;
  accentHex: string;
  textHex: string;
  shortCode: string;
}

export const FOOTBALL_TEAM_KITS: FootballTeamKit[] = [
  { id: 'iraq', name: 'Iraq', kind: 'country', primaryHex: '#15803D', accentHex: '#FFFFFF', textHex: '#FFFFFF', shortCode: 'IRQ' },
  { id: 'real_madrid', name: 'Real Madrid', kind: 'club', primaryHex: '#F3F4F6', accentHex: '#D4AF37', textHex: '#1E293B', shortCode: 'RMA' },
  { id: 'barcelona', name: 'Barcelona', kind: 'club', primaryHex: '#1D4ED8', accentHex: '#B91C1C', textHex: '#FACC15', shortCode: 'FCB' },
  { id: 'argentina', name: 'Argentina', kind: 'country', primaryHex: '#38BDF8', accentHex: '#FFFFFF', textHex: '#0F172A', shortCode: 'ARG' },
  { id: 'brazil', name: 'Brazil', kind: 'country', primaryHex: '#EAB308', accentHex: '#15803D', textHex: '#15803D', shortCode: 'BRA' },
  { id: 'france', name: 'France', kind: 'country', primaryHex: '#1E3A8A', accentHex: '#DC2626', textHex: '#FFFFFF', shortCode: 'FRA' },
  { id: 'england', name: 'England', kind: 'country', primaryHex: '#F8FAFC', accentHex: '#1D4ED8', textHex: '#0F172A', shortCode: 'ENG' },
  { id: 'man_city', name: 'Manchester City', kind: 'club', primaryHex: '#60A5FA', accentHex: '#FFFFFF', textHex: '#0F172A', shortCode: 'MCI' },
  { id: 'liverpool', name: 'Liverpool', kind: 'club', primaryHex: '#B91C1C', accentHex: '#FFFFFF', textHex: '#FFFFFF', shortCode: 'LIV' },
  { id: 'bayern', name: 'Bayern Munich', kind: 'club', primaryHex: '#DC2626', accentHex: '#FFFFFF', textHex: '#FFFFFF', shortCode: 'FCB' },
  { id: 'ac_milan', name: 'AC Milan', kind: 'club', primaryHex: '#111827', accentHex: '#DC2626', textHex: '#FFFFFF', shortCode: 'ACM' },
];
