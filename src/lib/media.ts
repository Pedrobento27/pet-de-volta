// Fotos e vídeo de bancos gratuitos, sem marca d'água e liberados para uso comercial sem atribuição
// (licenças Pexels e Mixkit). Créditos ficam aqui para referência.
export const pexels = (id: number, w = 1200) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

// Vídeos Mixkit enviados pelo Pedro, recodificados e servidos pelo próprio site (public/media).
export const HERO_VIDEO = '/media/hero-cao.mp4'; // border collie com tag de osso dando a pata
export const HERO_POSTER = '/media/hero-cao.jpg';
export const PLUS_VIDEO = '/media/plus-gato.mp4'; // carinho em gato preto com tag na coleira

export const PHOTOS = {
  plus: { src: '/media/plus-gato.jpg', alt: 'Tutora fazendo carinho em um gato preto com a tag na coleira' },
  casal: { src: pexels(5763537), alt: 'Casal passeando com dois cachorros no parque' },
  manta: { src: pexels(16440218), alt: 'Gato e cachorro juntos em uma manta' },
  filhote: { src: pexels(7527370), alt: 'Labrador conhecendo um filhote de gato' },
};
