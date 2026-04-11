export interface PhoneCountry {
  iso: string;
  dialCode: string;
  flag: string;
  name: string;
}

export const phoneCountries: PhoneCountry[] = [
  { iso: "MA", dialCode: "212", flag: "🇲🇦", name: "Maroc" },
  { iso: "FR", dialCode: "33",  flag: "🇫🇷", name: "France" },
  { iso: "ES", dialCode: "34",  flag: "🇪🇸", name: "Espagne" },
  { iso: "DZ", dialCode: "213", flag: "🇩🇿", name: "Algérie" },
  { iso: "TN", dialCode: "216", flag: "🇹🇳", name: "Tunisie" },
  { iso: "LY", dialCode: "218", flag: "🇱🇾", name: "Libye" },
  { iso: "EG", dialCode: "20",  flag: "🇪🇬", name: "Égypte" },
  { iso: "SA", dialCode: "966", flag: "🇸🇦", name: "Arabie Saoudite" },
  { iso: "AE", dialCode: "971", flag: "🇦🇪", name: "Émirats Arabes Unis" },
  { iso: "QA", dialCode: "974", flag: "🇶🇦", name: "Qatar" },
  { iso: "KW", dialCode: "965", flag: "🇰🇼", name: "Koweït" },
  { iso: "BH", dialCode: "973", flag: "🇧🇭", name: "Bahreïn" },
  { iso: "OM", dialCode: "968", flag: "🇴🇲", name: "Oman" },
  { iso: "JO", dialCode: "962", flag: "🇯🇴", name: "Jordanie" },
  { iso: "LB", dialCode: "961", flag: "🇱🇧", name: "Liban" },
  { iso: "SY", dialCode: "963", flag: "🇸🇾", name: "Syrie" },
  { iso: "IQ", dialCode: "964", flag: "🇮🇶", name: "Irak" },
  { iso: "PS", dialCode: "970", flag: "🇵🇸", name: "Palestine" },
  { iso: "YE", dialCode: "967", flag: "🇾🇪", name: "Yémen" },
  { iso: "MR", dialCode: "222", flag: "🇲🇷", name: "Mauritanie" },
  { iso: "SN", dialCode: "221", flag: "🇸🇳", name: "Sénégal" },
  { iso: "ML", dialCode: "223", flag: "🇲🇱", name: "Mali" },
  { iso: "CI", dialCode: "225", flag: "🇨🇮", name: "Côte d'Ivoire" },
  { iso: "GH", dialCode: "233", flag: "🇬🇭", name: "Ghana" },
  { iso: "NG", dialCode: "234", flag: "🇳🇬", name: "Nigeria" },
  { iso: "CM", dialCode: "237", flag: "🇨🇲", name: "Cameroun" },
  { iso: "GA", dialCode: "241", flag: "🇬🇦", name: "Gabon" },
  { iso: "CD", dialCode: "243", flag: "🇨🇩", name: "Congo (RDC)" },
  { iso: "ET", dialCode: "251", flag: "🇪🇹", name: "Éthiopie" },
  { iso: "KE", dialCode: "254", flag: "🇰🇪", name: "Kenya" },
  { iso: "ZA", dialCode: "27",  flag: "🇿🇦", name: "Afrique du Sud" },
  { iso: "DE", dialCode: "49",  flag: "🇩🇪", name: "Allemagne" },
  { iso: "GB", dialCode: "44",  flag: "🇬🇧", name: "Royaume-Uni" },
  { iso: "IT", dialCode: "39",  flag: "🇮🇹", name: "Italie" },
  { iso: "BE", dialCode: "32",  flag: "🇧🇪", name: "Belgique" },
  { iso: "NL", dialCode: "31",  flag: "🇳🇱", name: "Pays-Bas" },
  { iso: "CH", dialCode: "41",  flag: "🇨🇭", name: "Suisse" },
  { iso: "PT", dialCode: "351", flag: "🇵🇹", name: "Portugal" },
  { iso: "SE", dialCode: "46",  flag: "🇸🇪", name: "Suède" },
  { iso: "NO", dialCode: "47",  flag: "🇳🇴", name: "Norvège" },
  { iso: "DK", dialCode: "45",  flag: "🇩🇰", name: "Danemark" },
  { iso: "FI", dialCode: "358", flag: "🇫🇮", name: "Finlande" },
  { iso: "AT", dialCode: "43",  flag: "🇦🇹", name: "Autriche" },
  { iso: "PL", dialCode: "48",  flag: "🇵🇱", name: "Pologne" },
  { iso: "CZ", dialCode: "420", flag: "🇨🇿", name: "République Tchèque" },
  { iso: "RO", dialCode: "40",  flag: "🇷🇴", name: "Roumanie" },
  { iso: "GR", dialCode: "30",  flag: "🇬🇷", name: "Grèce" },
  { iso: "RU", dialCode: "7",   flag: "🇷🇺", name: "Russie" },
  { iso: "TR", dialCode: "90",  flag: "🇹🇷", name: "Turquie" },
  { iso: "US", dialCode: "1",   flag: "🇺🇸", name: "États-Unis" },
  { iso: "CA", dialCode: "1",   flag: "🇨🇦", name: "Canada" },
  { iso: "MX", dialCode: "52",  flag: "🇲🇽", name: "Mexique" },
  { iso: "BR", dialCode: "55",  flag: "🇧🇷", name: "Brésil" },
  { iso: "AR", dialCode: "54",  flag: "🇦🇷", name: "Argentine" },
  { iso: "CN", dialCode: "86",  flag: "🇨🇳", name: "Chine" },
  { iso: "IN", dialCode: "91",  flag: "🇮🇳", name: "Inde" },
  { iso: "JP", dialCode: "81",  flag: "🇯🇵", name: "Japon" },
  { iso: "KR", dialCode: "82",  flag: "🇰🇷", name: "Corée du Sud" },
  { iso: "AU", dialCode: "61",  flag: "🇦🇺", name: "Australie" },
  { iso: "PK", dialCode: "92",  flag: "🇵🇰", name: "Pakistan" },
  { iso: "BD", dialCode: "880", flag: "🇧🇩", name: "Bangladesh" },
  { iso: "IR", dialCode: "98",  flag: "🇮🇷", name: "Iran" },
];

/**
 * Detects the dial code from a stored phone number string (digits only).
 * Checks longer codes first to avoid partial matches (e.g. "212" before "21").
 */
export const detectDialCode = (phoneNumber: string): string => {
  const d = phoneNumber.replace(/\D/g, "");
  if (!d) return "212";
  const sorted = [...phoneCountries].sort((a, b) => b.dialCode.length - a.dialCode.length);
  const match = sorted.find((c) => d.startsWith(c.dialCode));
  return match ? match.dialCode : "212";
};
