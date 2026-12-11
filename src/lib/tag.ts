// Endereço FIXO do QR code gravado nas tags. Nunca usar o endereço da página aberta.
export const TAG_BASE_URL = 'https://petdevolta.app';

export function tagUrl(code: string) {
  return `${TAG_BASE_URL}/p/${code.toUpperCase()}`;
}

export const SPECIES_LABEL: Record<string, string> = {
  cao: 'Cão',
  gato: 'Gato',
  outro: 'Outro',
};
