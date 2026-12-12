// Fotos e vídeo de bancos gratuitos, sem marca d'água e liberados para uso comercial sem atribuição
// (licenças Pexels e Mixkit). Créditos ficam aqui para referência.
export const pexels = (id: number, w = 1200) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

export const HERO_VIDEO = 'https://assets.mixkit.co/videos/101238/101238-720.mp4'; // Mixkit 101238 · menina brincando com o cachorro
export const HERO_POSTER = pexels(4453110, 1600); // Helena Lopes · família com cachorro

export const PHOTOS = {
  plus: { src: pexels(7329892), alt: 'Dois cachorros e um gato deitados juntos no sofá' },
  casal: { src: pexels(5763537), alt: 'Casal passeando com dois cachorros no parque' },
  manta: { src: pexels(16440218), alt: 'Gato e cachorro juntos em uma manta' },
  filhote: { src: pexels(7527370), alt: 'Labrador conhecendo um filhote de gato' },
};
