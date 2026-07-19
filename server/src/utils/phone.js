// Normalise un numéro de téléphone pour comparaison, quel que soit le format
// saisi (+229 XX XX XX XX, 0022912345678, 12 34 56 78, etc.).
// On compare uniquement les 8 derniers chiffres, ce qui couvre le format
// béninois standard et reste tolérant aux indicatifs pays / zéros initiaux.
export function normalizePhone(raw) {
  if (!raw) return '';
  const digitsOnly = String(raw).replace(/\D/g, '');
  return digitsOnly.slice(-8);
}
