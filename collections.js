/* Coleções do Explorar. Para adicionar uma coleção nova: copie um bloco, mude "slug" e preencha os campos.
   ordem: posição no Explorar | publicado: false esconde | destaque: true = tamanho grande na home
   capa: foto da home | video: MP4 da página da coleção (videoMobile: opcional, vídeo vertical para celular)
   chamada: opcional, linha pequena acima do nome no Explorar (padrão: "Brands Outlet Joinville")
   imagens: fotos extras | looks: fotos com as peças (preço em número; precoDe = preço antigo, opcional)
   genero do look: 'm' = Masculino, 'f' = Feminino (define em qual lado da página de Categorias as peças aparecem;
   dá para trocar só uma peça colocando genero dentro dela). Peça sem genero: o site tenta adivinhar pelo nome.
   categoria (opcional, dentro da peça): nome da categoria na página de Categorias. Sem ela, usa o nome da peça no plural.
   tamanhos (opcional, dentro da peça): ex. ['P', 'M', 'G']. Sem tamanhos, a sacola mostra "A confirmar".
   foto (opcional, dentro da peça): foto só daquela peça. Sem ela, a peça usa a foto do look (quando um look tem
   2 peças, as duas aparecem com a mesma foto).
   TODAS as peças das coleções aparecem automaticamente na página de Categorias.
   Preços, códigos e gêneros abaixo foram lidos das fotos enviadas: CONFERIR antes de publicar. */
window.BRANDS_COLECOES = [
  {
    slug: 'primavera-verao', nome: 'Coleção Brands Primavera / Verão', descricao: '',
    capa: 'assets/colecoes/primavera-verao.jpg', foco: '50% 30%',
    video: 'assets/colecoes/primavera-verao.mp4', videoMobile: '', poster: 'assets/colecoes/primavera-verao.jpg',
    imagens: ['assets/looks/pv-07.jpg'],
    looks: [
      { foto: 'assets/looks/pv-01.jpg', genero: 'm', pecas: [{ codigo: 'SM201981', nome: 'Camisa', preco: 119.99 }, { codigo: '31040', nome: 'Bermuda', preco: 129.99 }] },
      { foto: 'assets/looks/pv-02.jpg', genero: 'm', pecas: [{ codigo: '31036', nome: 'Camisa', preco: 119.99 }, { codigo: 'SH1', nome: 'Shorts', preco: 109.99 }] },
      { foto: 'assets/looks/pv-03.jpg', genero: 'f', pecas: [{ codigo: 'TRT-HF102529', nome: 'Blusa', preco: 79.99 }, { codigo: 'SH-YGZJ1690Y', nome: 'Shorts', preco: 129.99 }] },
      { foto: 'assets/looks/pv-04.jpg', genero: 'f', pecas: [{ codigo: 'F1248', nome: 'Blusa', preco: 109.99 }, { codigo: 'X2603568', nome: 'Calça', preco: 229.99 }] },
      { foto: 'assets/looks/pv-05.jpg', genero: 'f', pecas: [{ codigo: 'VES13089', nome: 'Vestido', preco: 219.99 }] },
      { foto: 'assets/looks/pv-06.jpg', genero: 'm', pecas: [{ codigo: 'BA-QX3422A', nome: 'Camisa', preco: 179.99 }, { codigo: 'CA-BS1627Y', nome: 'Calça', preco: 159.99 }] }
    ],
    ordem: 1, publicado: true, destaque: true
  },
  {
    slug: 'conforto', nome: 'Coleção Conforto', descricao: '',
    capa: 'assets/colecoes/conforto.jpg', foco: '50% 30%',
    video: 'assets/colecoes/conforto.mp4', videoMobile: '', poster: 'assets/colecoes/conforto.jpg',
    imagens: [],
    looks: [
      { foto: 'assets/looks/co-01.jpg', genero: 'm', pecas: [{ codigo: '50696', nome: 'Camiseta', preco: 119.99 }] },
      { foto: 'assets/looks/co-02.jpg', genero: 'm', pecas: [{ codigo: 'DTB2526040', nome: 'Camiseta', preco: 79.99 }] },
      { foto: 'assets/looks/co-03.jpg', genero: 'm', pecas: [{ codigo: 'MPL-QL3759', nome: 'Polo', preco: 199.99 }] },
      { foto: 'assets/looks/co-04.jpg', genero: 'm', pecas: [{ codigo: '28M13', nome: 'Jaqueta Old Money', categoria: 'Jaquetas', preco: 244.99, precoDe: 349.99 }] }
    ],
    ordem: 2, publicado: true, destaque: false
  },
  {
    slug: 'fitness', nome: 'Coleção Fitness', descricao: '',
    capa: 'assets/colecoes/fitness.jpg', foco: '45% 40%',
    video: 'assets/colecoes/fitness.mp4', videoMobile: '', poster: 'assets/colecoes/fitness.jpg',
    imagens: [],
    looks: [
      { foto: 'assets/looks/fi-01.jpg', genero: 'm', pecas: [{ codigo: '1612', nome: 'Polo', preco: 139.99 }, { codigo: 'TG2034', nome: 'Calça', preco: 209.99 }] },
      { foto: 'assets/looks/fi-02.jpg', genero: 'm', pecas: [{ codigo: 'SC1473', nome: 'Camiseta', preco: 119.99 }, { codigo: '31009', nome: 'Bermuda', preco: 119.99 }] },
      { foto: 'assets/looks/fi-03.jpg', genero: 'm', pecas: [{ codigo: '12359', nome: 'Polo', preco: 159.99 }, { codigo: '31009', nome: 'Bermuda', preco: 119.99 }] },
      { foto: 'assets/looks/fi-04.jpg', genero: 'f', pecas: [{ codigo: 'YU0005', nome: 'Macaquinho', preco: 159.99 }] },
      { foto: 'assets/looks/fi-05.jpg', genero: 'f', pecas: [{ codigo: 'YU7005', nome: 'Macaquinho', preco: 219.99 }] },
      { foto: 'assets/looks/fi-06.jpg', genero: 'f', pecas: [{ codigo: 'SHYU0050', nome: 'Top', preco: 89.99 }, { codigo: 'TPYU0050', nome: 'Shorts', preco: 109.99 }] }
    ],
    ordem: 3, publicado: true, destaque: false
  },
  {
    slug: 'acessorios', nome: 'Acessórios', descricao: '',
    capa: 'assets/colecoes/acessorios.jpg', foco: '45% 30%',
    video: 'assets/colecoes/acessorios.mp4', videoMobile: '', poster: 'assets/colecoes/acessorios.jpg',
    imagens: [], looks: [],
    ordem: 4, publicado: true, destaque: false
  }
];

/* Vídeos do topo da página de Categorias.
   video: MP4 horizontal (computador) | videoMobile: opcional, MP4 vertical para celular em pé
   poster: foto mostrada enquanto o vídeo carrega (se ficar vazio, usa a foto da primeira peça).
   foco: que parte do vídeo fica sempre visível ("horizontal vertical"). O segundo número perto de 0% = mostra o topo
   (rosto); 50% = centro. Ex.: '50% 8%' mantém o rosto do modelo no computador e no celular.
   Enquanto o arquivo não existir, aparece a foto. */
window.BRANDS_CATEGORIAS = {
  todos: { video: 'assets/hero.mp4', videoMobile: '', poster: 'assets/hero-poster.jpg', foco: '50% 40%' },
  masculino: { video: 'assets/categorias/masculino.mp4', videoMobile: '', poster: 'assets/categorias/masculino.jpg', foco: '50% 8%' },
  feminino: { video: 'assets/categorias/feminino.mp4', videoMobile: '', poster: 'assets/categorias/feminino.jpg', foco: '58% 6%' }
};
