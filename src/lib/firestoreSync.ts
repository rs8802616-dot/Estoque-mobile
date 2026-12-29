import { initializeApp, getApps } from 'firebase/app';
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  getDocs,
  getDoc,
  getFirestore,
  writeBatch,
  limit,
  getCountFromServer,
} from 'firebase/firestore';
import { db } from './firebase';
import { safeLocalStorageSet } from './safeStorage';
import {
  salvarImagemIndexedDB,
  obterFotoCache,
  salvarLoteImagensIndexedDB,
} from './imageIndexedDB';
import {
  Supermercado,
  ItemEstoque,
  ProdutoCatalogo,
  Venda,
  OperadorCaixa,
  ClienteDevedor,
  ComandaLocal,
  DespesaLoja,
  Orcamento,
  PedidoDelivery,
  ConfiguracaoDelivery,
  obterSlugCanonicoLoja,
} from '../types';
import {
  atualizarCodigosOcultosCardapio,
  montarEstoqueConvertidoSemCodigoBarras,
} from '../utils/produtoSemCodigoBarras';
import { sanitizarPedidoDeliveryParaFirestore } from '../utils/deliveryPedidoUtils';
import { extrairErroGravacaoSupermercado } from '../utils/deliveryPermissaoUtils';
import { obterSegmentoLoja } from '../utils/segmentoLojaUtils';

export { sanitizarPedidoDeliveryParaFirestore };

// Real-time listener for Supermercados (reflete deleções e adições instantaneamente)
export function extrairDadosPublicosLoja(loja: Supermercado): Partial<Supermercado> {
  return {
    id: loja.id,
    nome: loja.nome,
    slug: obterSlugCanonicoLoja(loja),
    telefone: loja.telefone,
    cidade: loja.cidade,
    endereco: loja.endereco,
    taxa_entrega: loja.taxa_entrega,
    taxas_bairro: loja.taxas_bairro,
    status: loja.status,
    permissoesLoja: loja.permissoesLoja,
    segmentoLoja: obterSegmentoLoja(loja),
    marca: loja.marca,
    logo_url: loja.logo_url,
    tempo_estimado_entrega: loja.tempo_estimado_entrega,
  };
}

export function subscribeLojasPublicas(
  callback: (lojas: Supermercado[]) => void,
  onErro?: (erro: any) => void
) {
  const colRef = collection(db, 'lojas_publico');
  let unsubFallback: (() => void) | null = null;
  const unsubPub = onSnapshot(
    colRef,
    (snapshot) => {
      const lojas: Supermercado[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Supermercado;
        if (data && data.nome) {
          lojas.push({ id: docSnap.id, ...data });
        }
      });
      if (lojas.length > 0) {
        callback(lojas);
      } else if (!unsubFallback) {
        // Fallback temporário caso lojas_publico ainda não tenha sido populada
        unsubFallback = subscribeSupermercados(
          (lojasFallback) => {
            callback(Array.isArray(lojasFallback) ? lojasFallback : []);
          },
          (err) => {
            onErro?.(err);
          }
        );
      }
    },
    (err) => {
      if (!unsubFallback) {
        unsubFallback = subscribeSupermercados(
          (lojasFallback) => {
            callback(Array.isArray(lojasFallback) ? lojasFallback : []);
          },
          (fallbackErr) => {
            onErro?.(fallbackErr || err);
          }
        );
      } else {
        onErro?.(err);
      }
    }
  );
  return () => {
    unsubPub();
    if (unsubFallback) unsubFallback();
  };
}

export function subscribeSupermercados(
  callback: (lojas: Supermercado[]) => void,
  onErro?: (erro: any) => void
) {
  const colRef = collection(db, 'supermercados');
  return onSnapshot(
    colRef,
    (snapshot) => {
      const lojas: Supermercado[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Supermercado;
        if (data && (data.nome || data.cnpj)) {
          lojas.push({ id: docSnap.id, ...data });
        }
      });
      if (lojas.length > 0) {
        // Preserva permissões de loja (ex: extensão de delivery) e tokens caso já existam localmente mais recentes
        try {
          const salvo = localStorage.getItem('lista_supermercados_app');
          if (salvo) {
            const locais: Supermercado[] = JSON.parse(salvo);
            lojas.forEach((remota) => {
              const local = locais.find((l) => l.id === remota.id);
              if (local) {
                if (!remota.permissoesLoja && local.permissoesLoja) {
                  remota.permissoesLoja = local.permissoesLoja;
                } else if (remota.permissoesLoja && local.permissoesLoja) {
                  remota.permissoesLoja = { ...local.permissoesLoja, ...remota.permissoesLoja };
                }
                if (!remota.token_admin && local.token_admin) remota.token_admin = local.token_admin;
                if (!remota.token_caixa && local.token_caixa) remota.token_caixa = local.token_caixa;
                if (!remota.token_garcom && local.token_garcom) remota.token_garcom = local.token_garcom;
                if (!remota.token_cozinha && local.token_cozinha) remota.token_cozinha = local.token_cozinha;
                if (remota.permitirVendaSemEstoque === undefined && typeof local.permitirVendaSemEstoque === 'boolean') {
                  remota.permitirVendaSemEstoque = local.permitirVendaSemEstoque;
                }
              }
            });
          }
        } catch (e) {}
        callback(lojas);
      } else {
        // Se a nuvem retornou vazio (modo offline), protege as lojas locais existentes
        try {
          const salvo = localStorage.getItem('lista_supermercados_app');
          if (salvo) {
            const parsed = JSON.parse(salvo);
            if (Array.isArray(parsed) && parsed.length > 0) {
              callback(parsed);
              return;
            }
          }
        } catch (e) {}
        callback([]);
      }
    },
    (err) => {
      console.error('[Firestore] Erro em subscribeSupermercados:', err);
      onErro?.(err);
      // Graceful offline fallback
      try {
        const salvo = localStorage.getItem('lista_supermercados_app');
        if (salvo) {
          const parsed = JSON.parse(salvo);
          if (Array.isArray(parsed) && parsed.length > 0) {
            callback(parsed);
          }
        }
      } catch (e) {}
    }
  );
}

export function subscribeSupermercadoUnico(
  lojaId: string,
  callback: (loja: Supermercado | null) => void
) {
  const safeId = sanitizarIdDoc(lojaId);
  if (!safeId) return () => {};
  const docRef = doc(db, 'supermercados', safeId);
  let unsubPubFallback: (() => void) | null = null;
  let ativo = true;

  const lerLojaLocalCache = (): Supermercado | null => {
    try {
      const salvo = localStorage.getItem('lista_supermercados_app');
      if (salvo) {
        const parsed = JSON.parse(salvo);
        if (Array.isArray(parsed)) {
          return (
            parsed.find((l: Supermercado) => l.id === lojaId || l.id === safeId) || null
          );
        }
      }
    } catch {}
    return null;
  };

  const lerFallbackLocal = () => {
    callback(lerLojaLocalCache());
  };

  const unsubPrincipal = onSnapshot(
    docRef,
    (docSnap) => {
      if (!docSnap.exists()) {
        lerFallbackLocal();
        return;
      }
      const remota = { id: docSnap.id, ...docSnap.data() } as Supermercado;
      try {
        const local = lerLojaLocalCache();
        if (local) {
          if (!remota.permissoesLoja && local.permissoesLoja) {
            remota.permissoesLoja = local.permissoesLoja;
          } else if (remota.permissoesLoja && local.permissoesLoja) {
            remota.permissoesLoja = { ...local.permissoesLoja, ...remota.permissoesLoja };
          }
          if (!remota.token_admin && local.token_admin) remota.token_admin = local.token_admin;
          if (!remota.token_caixa && local.token_caixa) remota.token_caixa = local.token_caixa;
          if (!remota.token_garcom && local.token_garcom) remota.token_garcom = local.token_garcom;
          if (!remota.token_cozinha && local.token_cozinha) remota.token_cozinha = local.token_cozinha;
          if (remota.permitirVendaSemEstoque === undefined && typeof local.permitirVendaSemEstoque === 'boolean') {
            remota.permitirVendaSemEstoque = local.permitirVendaSemEstoque;
          }
        }
      } catch {}
      callback(remota);
    },
    () => {
      lerFallbackLocal();
      if (!ativo || unsubPubFallback) return;
      const pubRef = doc(db, 'lojas_publico', safeId);
      unsubPubFallback = onSnapshot(
        pubRef,
        (pubSnap) => {
          if (!pubSnap.exists()) {
            lerFallbackLocal();
            return;
          }
          const local = lerLojaLocalCache();
          const pubData = pubSnap.data() as Partial<Supermercado>;
          const permissoesMescladas =
            pubData.permissoesLoja || local?.permissoesLoja
              ? {
                  ...(local?.permissoesLoja || {}),
                  ...(pubData.permissoesLoja || {}),
                }
              : undefined;
          const mesclada = {
            ...(local || {}),
            ...pubData,
            id: pubSnap.id,
            ...(permissoesMescladas ? { permissoesLoja: permissoesMescladas } : {}),
          } as Supermercado;
          callback(mesclada);
        },
        () => {
          lerFallbackLocal();
        }
      );
    }
  );

  return () => {
    ativo = false;
    unsubPrincipal();
    if (unsubPubFallback) unsubPubFallback();
  };
}

export function sanitizarItemEstoque(item: ItemEstoque): ItemEstoque {
  return {
    ...item,
    codigo: String(item?.codigo || item?.codigo_barras || '').trim(),
    nome: String(item?.nome || 'Produto').trim(),
    quantidade: Number.isFinite(Number(item?.quantidade)) ? Number(item.quantidade) : 0,
    preco_venda: Number.isFinite(Number(item?.preco_venda)) ? Number(item.preco_venda) : 0,
    preco_custo: Number.isFinite(Number(item?.preco_custo)) ? Number(item.preco_custo) : 0,
    validade: String(item?.validade || '').trim(),
    lote: String(item?.lote || '').trim(),
  };
}

// Buffer em memória para garantir atualização otimista instantânea e impedir que snapshots intermediários ocultem produtos recém-cadastrados
const itensRecemSalvosMemoria = new Map<string, { item: ItemEstoque; lojaId: string; timestamp: number }>();
const itensRecemExcluidosMemoria = new Map<string, number>();
const estoqueListenersPorLoja = new Map<string, Set<(itens: ItemEstoque[]) => void>>();

function gerarChaveItemEstoque(lojaId: string, codigo: string, validade: string, lote: string): string {
  return `${String(lojaId || '').trim()}_${String(codigo || '').trim()}_${String(validade || '2099-12-31').trim()}_${String(lote || '').trim()}`;
}

function notificarListenersEstoqueImediato(lojaId: string) {
  const listeners = estoqueListenersPorLoja.get(lojaId);
  if (!listeners || listeners.size === 0) return;

  try {
    const salvo = localStorage.getItem(`estoque_${lojaId}`);
    if (!salvo) return;
    const parsed = JSON.parse(salvo);
    if (!Array.isArray(parsed)) return;
    const itens = parsed.filter((x) => x && (x.codigo || x.codigo_barras)).map(sanitizarItemEstoque);
    listeners.forEach((cb) => {
      try {
        cb(itens);
      } catch (e) {}
    });
  } catch (e) {}
}

// Real-time listener for Estoque com proteção Offline-First (nunca apaga dados locais)
export function subscribeEstoque(lojaId: string, callback: (itens: ItemEstoque[]) => void) {
  if (!lojaId) return () => {};

  if (!estoqueListenersPorLoja.has(lojaId)) {
    estoqueListenersPorLoja.set(lojaId, new Set());
  }
  estoqueListenersPorLoja.get(lojaId)!.add(callback);

  const colRef = collection(db, 'estoque');
  const q = query(colRef, where('lojaId', '==', lojaId));
  const unsubSnapshot = onSnapshot(
    q,
    (snapshot) => {
      const agora = Date.now();
      const mapaRemotosPorChave = new Map<string, ItemEstoque>();
      const safeLojaId = sanitizarIdDoc(lojaId || 'loja_padrao');

      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as ItemEstoque;
        if (data && (data.codigo || data.codigo_barras)) {
          const itemSanitizado = sanitizarItemEstoque({ ...data, firestoreDocId: docSnap.id });
          const chaveExclusao = gerarChaveItemEstoque(lojaId, itemSanitizado.codigo, itemSanitizado.validade, itemSanitizado.lote);
          const tsExcluido = itensRecemExcluidosMemoria.get(chaveExclusao);
          if (tsExcluido && agora - tsExcluido < 15000) {
            return; // Ignora item recém-excluído caso snapshot antigo ainda o traga
          }

          const canonicalDocId = `${safeLojaId}_${sanitizarIdDoc(itemSanitizado.codigo || 'semcod')}_${sanitizarIdDoc(itemSanitizado.validade || 'semval')}_${sanitizarIdDoc(itemSanitizado.lote || 'semlote')}`;
          const existente = mapaRemotosPorChave.get(chaveExclusao);
          if (!existente) {
            mapaRemotosPorChave.set(chaveExclusao, itemSanitizado);
          } else {
            // Se houver duplicata do mesmo lote no Firestore (ID antigo vs canônico), mantém o canônico e remove o obsoleto
            const existenteEhCanonico = existente.firestoreDocId === canonicalDocId;
            const novoEhCanonico = docSnap.id === canonicalDocId;
            if (novoEhCanonico && !existenteEhCanonico) {
              if (existente.firestoreDocId) {
                deleteDoc(doc(db, 'estoque', existente.firestoreDocId)).catch(() => {});
              }
              mapaRemotosPorChave.set(chaveExclusao, itemSanitizado);
            } else if (!novoEhCanonico) {
              deleteDoc(docSnap.ref).catch(() => {});
            }
          }
        }
      });

      const itensRemotos: ItemEstoque[] = Array.from(mapaRemotosPorChave.values());

      // Ler dados locais para preservar eventuais fotos que não subiram pro remoto
      let itensLocais: ItemEstoque[] = [];
      try {
        const salvo = localStorage.getItem(`estoque_${lojaId}`);
        if (salvo) {
          const parsed = JSON.parse(salvo);
          if (Array.isArray(parsed)) {
            itensLocais = parsed.filter((x) => x && (x.codigo || x.codigo_barras)).map(sanitizarItemEstoque);
          }
        }
      } catch (e) {}

      const mapaLocal = new Map<string, ItemEstoque>();
      itensLocais.forEach((item) => {
        const chave = `${item.codigo}_${item.validade || ''}_${item.lote || ''}`;
        mapaLocal.set(chave, item);
        mapaLocal.set(item.codigo, item);
      });

      if (itensRemotos.length === 0) {
        // Verifica se há itens recém-salvos em memória para esta loja
        const recemSalvosLoja: ItemEstoque[] = [];
        itensRecemSalvosMemoria.forEach((reg) => {
          if (reg.lojaId === lojaId && agora - reg.timestamp < 30000) {
            recemSalvosLoja.push(reg.item);
          }
        });

        if (recemSalvosLoja.length > 0) {
          safeLocalStorageSet(`estoque_${lojaId}`, JSON.stringify(recemSalvosLoja));
          callback(recemSalvosLoja);
          return;
        }

        // Se a nuvem retornou vazia e a resposta não é de cache offline, o estoque está genuinamente vazio
        if (snapshot.empty && !snapshot.metadata.fromCache) {
          try {
            safeLocalStorageSet(`estoque_${lojaId}`, JSON.stringify([]));
          } catch (e) {}
          callback([]);
          return;
        }

        // Se estiver offline ou carregando inicialmente
        if (itensLocais.length > 0) {
          callback(itensLocais);
        } else {
          callback([]);
        }
        return;
      }

      // Constrói a lista baseando-se nos itens que existem no banco remoto,
      // preservando as fotos locais e do cache IndexedDB caso o remoto tenha vindo sem foto
      const chavesPresentes = new Set<string>();
      const itensAtualizados = itensRemotos.map((remoto) => {
        const chave = `${remoto.codigo}_${remoto.validade || ''}_${remoto.lote || ''}`;
        const chaveCompleta = gerarChaveItemEstoque(lojaId, remoto.codigo, remoto.validade, remoto.lote);
        chavesPresentes.add(chaveCompleta);

        const recemSalvo = itensRecemSalvosMemoria.get(chaveCompleta);
        const baseRemoto = recemSalvo && agora - recemSalvo.timestamp < 15000 ? recemSalvo.item : remoto;

        const local = mapaLocal.get(chave) || mapaLocal.get(remoto.codigo);
        const fotoCache = obterFotoCache(remoto.codigo) || '';
        // Prioriza dados remotos (edições de outros terminais) e usa cache local apenas como fallback
        const fotoFinal = (baseRemoto.foto && baseRemoto.foto.trim()) || (local?.foto && local.foto.trim()) || fotoCache || '';
        const nomeFinal = (baseRemoto.nome && baseRemoto.nome.trim()) || (local?.nome && local.nome.trim()) || '';
        const descricaoFinal = (baseRemoto.descricao && baseRemoto.descricao.trim()) || (local?.descricao && local.descricao.trim()) || '';
        const marcaFinal = (baseRemoto.marca && baseRemoto.marca.trim()) || (local?.marca && local.marca.trim()) || '';
        const categoriaFinal = (baseRemoto.categoria && baseRemoto.categoria.trim()) || (local?.categoria && local.categoria.trim()) || '';

        // Se veio foto base64 no documento remoto e não tínhamos local, assegura cache no IndexedDB
        if (baseRemoto.foto && baseRemoto.foto.startsWith('data:image') && baseRemoto.codigo && !fotoCache) {
          salvarImagemIndexedDB(baseRemoto.codigo, baseRemoto.foto).catch(() => {});
        }

        return sanitizarItemEstoque({
          ...baseRemoto,
          nome: nomeFinal,
          marca: marcaFinal,
          categoria: categoriaFinal,
          descricao: descricaoFinal,
          quantidade: baseRemoto.quantidade !== undefined ? Number(baseRemoto.quantidade) : (local?.quantidade || 0),
          preco_venda: Number(baseRemoto.preco_venda) || Number(local?.preco_venda) || 0,
          preco_custo: Number(baseRemoto.preco_custo) || Number(local?.preco_custo) || 0,
          foto: fotoFinal,
        });
      });

      // Mescla qualquer produto recém-cadastrado nesta sessão que ainda esteja em trânsito para o Firestore
      itensRecemSalvosMemoria.forEach((reg, chaveCompleta) => {
        if (reg.lojaId === lojaId && agora - reg.timestamp < 30000 && !chavesPresentes.has(chaveCompleta)) {
          chavesPresentes.add(chaveCompleta);
          itensAtualizados.push(sanitizarItemEstoque(reg.item));
        }
      });

      // Atualiza o cache local para refletir as adições e exclusões com exatidão
      try {
        safeLocalStorageSet(`estoque_${lojaId}`, JSON.stringify(itensAtualizados));
      } catch (e) {}

      callback(itensAtualizados);
    },
    (_err) => {
      // Em caso de falha de conexão/offline, carrega do localStorage local imediatamente
      try {
        const salvo = localStorage.getItem(`estoque_${lojaId}`);
        if (salvo) {
          const itensLocais = JSON.parse(salvo);
          if (Array.isArray(itensLocais) && itensLocais.length > 0) {
            callback(itensLocais.filter((x) => x && (x.codigo || x.codigo_barras)).map(sanitizarItemEstoque));
          }
        }
      } catch (e) {}
    }
  );

  return () => {
    const set = estoqueListenersPorLoja.get(lojaId);
    if (set) {
      set.delete(callback);
    }
    unsubSnapshot();
  };
}

// Real-time listener for Catálogo Global DESATIVADO PARA PROTEÇÃO DE COTA (Zero leituras na nuvem)
// Proteção estrita: NUNCA executa onSnapshot ou getDocs em massa na coleção 'catalogo_global' (14.207 docs).
// Novos produtos são pesquisados 1 a 1 sob demanda via getDoc(doc(db, 'catalogo_global', barcode)).
export function subscribeCatalogo(callback: (produtos: ProdutoCatalogo[]) => void) {
  try {
    const salvo = localStorage.getItem('catalogoGlobalFirebase');
    if (salvo) {
      const parsed = JSON.parse(salvo);
      if (Array.isArray(parsed) && parsed.length > 0) {
        callback(parsed);
      }
    }
  } catch (e) {}
  return () => {};
}

// Real-time listener for Vendas (carrega todo o histórico da loja para relatórios e gráficos completos)
export function subscribeVendas(
  lojaId: string,
  callback: (vendas: Venda[]) => void,
  onErro?: (err: any) => void
) {
  const colRef = collection(db, 'vendas');
  const q = query(colRef, where('lojaId', '==', lojaId));
  return onSnapshot(
    q,
    (snapshot) => {
      const listaRemota: Venda[] = [];
      snapshot.forEach((docSnap) => {
        const v = { id: docSnap.id, ...docSnap.data() } as Venda;
        if (v && v.id) {
          listaRemota.push(v);
        }
      });

      let listaLocal: Venda[] = [];
      try {
        const salvo = localStorage.getItem(`vendas_${lojaId}`);
        if (salvo) listaLocal = JSON.parse(salvo);
      } catch (e) {}

      if (listaRemota.length === 0) {
        if (listaLocal.length > 0) {
          callback(listaLocal);
        } else {
          callback([]);
        }
        return;
      }

      const mapaVendas = new Map<string, Venda>();
      listaRemota.forEach((v) => mapaVendas.set(v.id, v));
      listaLocal.forEach((v) => {
        if (!mapaVendas.has(v.id)) mapaVendas.set(v.id, v);
      });

      const lista = Array.from(mapaVendas.values());
      lista.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      callback(lista);
    },
    (err) => {
      console.error('[Firestore] Erro em subscribeVendas:', err?.code || err?.message || err);
      onErro?.(err);
      try {
        const salvo = localStorage.getItem(`vendas_${lojaId}`);
        if (salvo) callback(JSON.parse(salvo));
      } catch (e) {}
    }
  );
}

// Real-time listener for Operadores
export function subscribeOperadores(lojaId: string, callback: (operadores: OperadorCaixa[]) => void) {
  const colRef = collection(db, 'operadores');
  const q = query(colRef, where('lojaId', '==', lojaId));
  return onSnapshot(
    q,
    (snapshot) => {
      const listaRemota: OperadorCaixa[] = [];
      snapshot.forEach((docSnap) => {
        const op = { id: docSnap.id, ...docSnap.data() } as OperadorCaixa;
        if (op && op.id) {
          listaRemota.push(op);
        }
      });

      let listaLocal: OperadorCaixa[] = [];
      try {
        const salvo = localStorage.getItem(`operadores_caixa_${lojaId}`);
        if (salvo) listaLocal = JSON.parse(salvo);
      } catch (e) {}

      if (listaRemota.length === 0) {
        if (!snapshot.metadata.fromCache) {
          safeLocalStorageSet(`operadores_caixa_${lojaId}`, JSON.stringify([]));
          callback([]);
        } else if (listaLocal.length > 0) {
          callback(listaLocal);
        } else {
          callback([]);
        }
        return;
      }

      safeLocalStorageSet(`operadores_caixa_${lojaId}`, JSON.stringify(listaRemota));
      callback(listaRemota);
    },
    (_err) => {
      try {
        const salvo = localStorage.getItem(`operadores_caixa_${lojaId}`);
        if (salvo) callback(JSON.parse(salvo));
      } catch (e) {}
    }
  );
}

// Real-time listener for Clientes Devedores
export function subscribeClientesDevedores(lojaId: string, callback: (clientes: ClienteDevedor[]) => void) {
  const colRef = collection(db, 'clientes_devedores');
  const q = query(colRef, where('lojaId', '==', lojaId));
  return onSnapshot(
    q,
    (snapshot) => {
      const listaRemota: ClienteDevedor[] = [];
      snapshot.forEach((docSnap) => {
        const c = { id: docSnap.id, ...docSnap.data() } as ClienteDevedor;
        if (c && c.id) {
          listaRemota.push(c);
        }
      });

      let listaLocal: ClienteDevedor[] = [];
      try {
        const salvo = localStorage.getItem(`clientes_devedores_${lojaId}`);
        if (salvo) listaLocal = JSON.parse(salvo);
      } catch (e) {}

      if (listaRemota.length === 0) {
        if (!snapshot.metadata.fromCache) {
          safeLocalStorageSet(`clientes_devedores_${lojaId}`, JSON.stringify([]));
          callback([]);
        } else if (listaLocal.length > 0) {
          callback(listaLocal);
        } else {
          callback([]);
        }
        return;
      }

      safeLocalStorageSet(`clientes_devedores_${lojaId}`, JSON.stringify(listaRemota));
      callback(listaRemota);
    },
    (_err) => {
      try {
        const salvo = localStorage.getItem(`clientes_devedores_${lojaId}`);
        if (salvo) callback(JSON.parse(salvo));
      } catch (e) {}
    }
  );
}

// Real-time listener for Despesas & Boletos da Loja
export function subscribeDespesasLoja(lojaId: string, callback: (despesas: DespesaLoja[]) => void) {
  const colRef = collection(db, 'despesas_loja');
  const q = query(colRef, where('lojaId', '==', lojaId));
  return onSnapshot(
    q,
    (snapshot) => {
      const listaRemota: DespesaLoja[] = [];
      snapshot.forEach((docSnap) => {
        const d = { id: docSnap.id, ...docSnap.data() } as DespesaLoja;
        if (d && d.id) {
          listaRemota.push(d);
        }
      });

      let listaLocal: DespesaLoja[] = [];
      try {
        const salvo = localStorage.getItem(`despesas_loja_${lojaId}`);
        if (salvo) listaLocal = JSON.parse(salvo);
      } catch (e) {}

      if (listaRemota.length === 0) {
        if (!snapshot.metadata.fromCache) {
          safeLocalStorageSet(`despesas_loja_${lojaId}`, JSON.stringify([]));
          callback([]);
        } else if (listaLocal.length > 0) {
          callback(listaLocal);
        } else {
          callback([]);
        }
        return;
      }

      safeLocalStorageSet(`despesas_loja_${lojaId}`, JSON.stringify(listaRemota));
      callback(listaRemota);
    },
    (_err) => {
      try {
        const salvo = localStorage.getItem(`despesas_loja_${lojaId}`);
        if (salvo) callback(JSON.parse(salvo));
      } catch (e) {}
    }
  );
}

// Helper to sanitize document ID strings for Firestore (removes / \ spaces etc)
export function sanitizarIdDoc(id: string): string {
  if (!id) return 'doc_' + Date.now();
  return String(id).replace(/[\/\\]/g, '_').replace(/[\s\t\n#?\[\]]/g, '_');
}

// Helper to sanitize objects for Firestore (removes undefined values recursively)
function limparUndefined<T>(data: T): T {
  return JSON.parse(JSON.stringify(data));
}

// Save or Update Supermercado
export async function salvarSupermercadoFirestore(
  loja: Supermercado
): Promise<{ ok: boolean; permissaoNegada?: boolean; codigo?: string; erro?: string }> {
  try {
    const docId = sanitizarIdDoc(loja.id);
    const docRef = doc(db, 'supermercados', docId);
    await setDoc(docRef, limparUndefined(loja), { merge: true });
    // Espelha apenas dados públicos não-sensíveis para o Cardápio Digital
    try {
      const pubRef = doc(db, 'lojas_publico', docId);
      await setDoc(pubRef, limparUndefined(extrairDadosPublicosLoja(loja)), { merge: true });
    } catch (pubErr) {
      console.warn('Aviso ao espelhar loja em lojas_publico:', pubErr);
    }
    return { ok: true };
  } catch (err: any) {
    const info = extrairErroGravacaoSupermercado(err);
    if (info.permissaoNegada) {
      console.warn('Permissão negada ao salvar supermercado no Firestore:', info.mensagem);
    } else {
      console.error('Erro ao salvar supermercado no Firestore:', err);
    }
    return {
      ok: false,
      permissaoNegada: info.permissaoNegada,
      codigo: info.codigo,
      erro: info.mensagem,
    };
  }
}

// Save or Update Item no Estoque
export async function salvarItemEstoqueFirestore(item: ItemEstoque, lojaId: string, lancarErro: boolean = false) {
  try {
    const itemLimpo = sanitizarItemEstoque({ ...item, lojaId });
    const safeLojaId = sanitizarIdDoc(lojaId || 'loja_padrao');
    const safeCod = sanitizarIdDoc(itemLimpo.codigo || 'semcod');
    const safeVal = sanitizarIdDoc(itemLimpo.validade || 'semval');
    const safeLote = sanitizarIdDoc(itemLimpo.lote || 'semlote');
    const canonicalDocId = `${safeLojaId}_${safeCod}_${safeVal}_${safeLote}`;
    const targetDocId = itemLimpo.firestoreDocId || canonicalDocId;
    const itemComDocId: ItemEstoque = { ...itemLimpo, firestoreDocId: targetDocId };

    const chaveMemoria = gerarChaveItemEstoque(lojaId, itemLimpo.codigo, itemLimpo.validade, itemLimpo.lote);
    itensRecemExcluidosMemoria.delete(chaveMemoria);
    itensRecemSalvosMemoria.set(chaveMemoria, {
      item: itemComDocId,
      lojaId,
      timestamp: Date.now(),
    });

    // Atualiza localStorage e notifica listeners imediatamente (UI otimista instantânea)
    try {
      const salvo = localStorage.getItem(`estoque_${lojaId}`);
      const listaAtual: ItemEstoque[] = salvo ? JSON.parse(salvo) : [];
      if (Array.isArray(listaAtual)) {
        const idx = listaAtual.findIndex(
          (x) =>
            String(x?.codigo || '').trim() === itemLimpo.codigo &&
            String(x?.validade || '').trim() === itemLimpo.validade &&
            String(x?.lote || '').trim() === itemLimpo.lote
        );
        if (idx !== -1) {
          listaAtual[idx] = itemComDocId;
        } else {
          listaAtual.push(itemComDocId);
        }
        safeLocalStorageSet(`estoque_${lojaId}`, JSON.stringify(listaAtual));
        notificarListenersEstoqueImediato(lojaId);
      }
    } catch (e) {}

    const { firestoreDocId: _omitDocId, ...dadosSemDocId } = itemLimpo;
    const docRef = doc(db, 'estoque', targetDocId);
    await setDoc(docRef, limparUndefined({ ...dadosSemDocId, lojaId }), { merge: true });

    // Remove eventuais duplicatas com ID diferente para o mesmo (lojaId, codigo, validade, lote)
    if (!item.firestoreDocId) {
      try {
        const qDup = query(collection(db, 'estoque'), where('lojaId', '==', lojaId), where('codigo', '==', itemLimpo.codigo));
        const snapDup = await getDocs(qDup);
        for (const d of snapDup.docs) {
          if (d.id === targetDocId) continue;
          const dData = d.data() as ItemEstoque;
          const dVal = String(dData.validade || '').trim();
          const dLote = String(dData.lote || '').trim();
          if (dVal === itemLimpo.validade && dLote === itemLimpo.lote) {
            await deleteDoc(d.ref);
          }
        }
      } catch (_) {}
    }
  } catch (err: any) {
    if (err?.code === 'permission-denied' || err?.message?.includes('permission')) {
      console.warn('Aviso: Permissão de escrita pendente no Firestore para itens de estoque.');
    } else {
      console.warn('Aviso ao salvar item no estoque no Firestore (mantido localmente offline):', err);
    }
    if (lancarErro) throw err;
  }
}

// Sync entire Estoque list
export async function sincronizarEstoqueCompletoFirestore(itens: ItemEstoque[], lojaId: string) {
  try {
    for (const item of itens) {
      await salvarItemEstoqueFirestore(item, lojaId);
    }
  } catch (err) {
    console.error('Erro ao sincronizar estoque completo:', err);
  }
}

// Propagate Global Catalog updates to all stores/supermarkets/adegas in Firestore
export async function propagarAtualizacaoCatalogoGlobalParaTodasLojasFirestore(prod: ProdutoCatalogo) {
  try {
    const cleanCod = prod.codigo?.trim();
    if (!cleanCod) return;

    const colRef = collection(db, 'estoque');
    const updatePromises: Promise<any>[] = [];

    // 1. Busca por 'codigo'
    const qCod = query(colRef, where('codigo', '==', cleanCod));
    const snapCod = await getDocs(qCod);
    snapCod.forEach((docSnap) => {
      const data = docSnap.data() as ItemEstoque;
      const updateData: Partial<ItemEstoque> = {
        nome: prod.nome?.trim() || data.nome,
        marca: prod.marca?.trim() || data.marca || '',
        categoria: prod.categoria?.trim() || data.categoria || '',
      };
      if (prod.imagem !== undefined) {
        updateData.foto = prod.imagem.trim();
      }
      updatePromises.push(setDoc(docSnap.ref, limparUndefined(updateData), { merge: true }));
    });

    // 2. Busca por 'codigo_barras' caso haja docs antigos
    const qBar = query(colRef, where('codigo_barras', '==', cleanCod));
    const snapBar = await getDocs(qBar);
    snapBar.forEach((docSnap) => {
      // Se não foi atualizado na query anterior
      if (!snapCod.docs.some((d) => d.id === docSnap.id)) {
        const data = docSnap.data() as ItemEstoque;
        const updateData: Partial<ItemEstoque> = {
          nome: prod.nome?.trim() || data.nome,
          marca: prod.marca?.trim() || data.marca || '',
          categoria: prod.categoria?.trim() || data.categoria || '',
        };
        if (prod.imagem !== undefined) {
          updateData.foto = prod.imagem.trim();
        }
        updatePromises.push(setDoc(docSnap.ref, limparUndefined(updateData), { merge: true }));
      }
    });

    if (updatePromises.length > 0) {
      await Promise.all(updatePromises);
    }
  } catch (err) {
    console.warn('Aviso ao propagar atualização do catálogo para todas as lojas no Firestore:', err);
  }
}

// Save or Update Produto no Catálogo Global
export async function salvarProdutoCatalogoFirestore(
  prod: ProdutoCatalogo,
  propagarParaLojas: boolean = false,
  lancarErro: boolean = false
) {
  try {
    const safeCod = sanitizarIdDoc(prod.codigo || 'semcod');
    const docGlobalRef = doc(db, 'catalogo_global', safeCod);
    await setDoc(docGlobalRef, limparUndefined(prod), { merge: true });

    // Proteção de Cota: Propagação só ocorre se solicitada explicitamente (ex: edição manual de cadastro)
    // NUNCA em importações ou sincronizações em massa, pois cada chamada executa 2 consultas getDocs no Firestore
    if (propagarParaLojas) {
      await propagarAtualizacaoCatalogoGlobalParaTodasLojasFirestore(prod);
    }
  } catch (err: any) {
    if (err?.code === 'permission-denied' || err?.message?.includes('permission')) {
      console.warn('Aviso: Permissão de escrita pendente no Firestore para catálogo de produtos.');
    } else {
      console.warn('Aviso ao salvar no catalogo global no Firestore (mantido localmente offline):', err);
    }
    if (lancarErro) throw err;
  }
}

// Salva Lote de Produtos no Catálogo Global com writeBatch (em blocos de 450)
export async function salvarLoteProdutosCatalogoFirestore(prods: ProdutoCatalogo[]) {
  if (!Array.isArray(prods) || prods.length === 0) return;
  const TAMANHO_CHUNK = 450;
  for (let i = 0; i < prods.length; i += TAMANHO_CHUNK) {
    const chunk = prods.slice(i, i + TAMANHO_CHUNK);
    const batch = writeBatch(db);
    chunk.forEach((prod) => {
      const safeCod = sanitizarIdDoc(prod.codigo || 'semcod');
      const docGlobalRef = doc(db, 'catalogo_global', safeCod);
      batch.set(docGlobalRef, limparUndefined(prod), { merge: true });
    });
    try {
      await batch.commit();
    } catch (err: any) {
      console.warn('Aviso ao gravar lote no catalogo_global:', err);
      if (err?.code === 'resource-exhausted' || err?.message?.toLowerCase().includes('quota')) {
        throw new Error('Limite diário de gravações do Firebase atingido! Aguarde o reset diário para enviar mais lotes.');
      }
      throw err;
    }
  }
}

// Direct Lookup in Firestore Catalog by Barcode
export async function buscarProdutoCatalogoFirestore(codigo: string): Promise<ProdutoCatalogo | null> {
  try {
    const cleanCod = codigo.trim();
    if (!cleanCod) return null;
    const safeCod = sanitizarIdDoc(cleanCod);
    const docRef = doc(db, 'catalogo_global', safeCod);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return snap.data() as ProdutoCatalogo;
    }
    // Try query if ID was stored differently (limit(1) garante no máximo 1 leitura)
    const q = query(collection(db, 'catalogo_global'), where('codigo', '==', cleanCod), limit(1));
    const qSnap = await getDocs(q);
    if (!qSnap.empty) {
      return qSnap.docs[0].data() as ProdutoCatalogo;
    }
    return null;
  } catch (err) {
    console.warn('Aviso ao consultar produto no catalogo do Firestore:', err);
    return null;
  }
}

// Direct Lookup in Firestore Inventory by Barcode (across current store or any store)
export async function buscarItemEstoquePorCodigoFirestore(codigo: string, lojaId?: string): Promise<ItemEstoque | null> {
  try {
    const cleanCod = codigo.trim();
    if (!cleanCod) return null;
    const colRef = collection(db, 'estoque');
    const q = lojaId
      ? query(colRef, where('codigo', '==', cleanCod), where('lojaId', '==', lojaId), limit(1))
      : query(colRef, where('codigo', '==', cleanCod), limit(1));
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs[0].data() as ItemEstoque;
    }
    return null;
  } catch (err) {
    console.warn('Aviso ao consultar item no estoque do Firestore:', err);
    return null;
  }
}

// Save Venda
export async function salvarVendaFirestore(venda: Venda) {
  try {
    const docId = sanitizarIdDoc(venda.id);
    const docRef = doc(db, 'vendas', docId);
    await setDoc(docRef, limparUndefined(venda), { merge: true });
  } catch (err) {
    console.error('Erro ao salvar venda no Firestore:', err);
    throw err;
  }
}

// Save Operador
export async function salvarOperadorFirestore(op: OperadorCaixa) {
  try {
    const docId = sanitizarIdDoc(op.id);
    const docRef = doc(db, 'operadores', docId);
    await setDoc(docRef, limparUndefined(op), { merge: true });
  } catch (err) {
    console.error('Erro ao salvar operador no Firestore:', err);
  }
}

// Delete Item do Estoque
export async function excluirItemEstoqueFirestore(
  codigo: string,
  validade: string,
  lote: string,
  lojaId: string,
  lancarErro: boolean = false
) {
  try {
    const cleanCod = String(codigo || '').trim();
    const cleanVal = String(validade || '').trim();
    const cleanLote = String(lote || '').trim();
    const safeLojaId = sanitizarIdDoc(lojaId || 'loja_padrao');
    const safeCod = sanitizarIdDoc(cleanCod || 'semcod');
    const safeVal = sanitizarIdDoc(cleanVal || 'semval');
    const safeLote = sanitizarIdDoc(cleanLote || 'semlote');
    const docId = `${safeLojaId}_${safeCod}_${safeVal}_${safeLote}`;

    // Remove do buffer otimista e marca como recém-excluído para evitar reaparecimento por snapshot atrasado
    const chaveCompleta = gerarChaveItemEstoque(lojaId, cleanCod, cleanVal, cleanLote);
    itensRecemSalvosMemoria.delete(chaveCompleta);
    itensRecemExcluidosMemoria.set(chaveCompleta, Date.now());
    if (!cleanVal || cleanVal === '2099-12-31') {
      const chaveCompletaPadrao = gerarChaveItemEstoque(lojaId, cleanCod, '2099-12-31', cleanLote);
      itensRecemSalvosMemoria.delete(chaveCompletaPadrao);
      itensRecemExcluidosMemoria.set(chaveCompletaPadrao, Date.now());
    }

    // Tenta apagar docId padrão
    let primeiroErroDelete: any = null;
    try {
      await deleteDoc(doc(db, 'estoque', docId));
    } catch (e) {
      primeiroErroDelete = e;
    }

    // Somente se validade era vazia ou 2099-12-31, tenta apagar ambas as variações de docId
    if (!cleanVal || cleanVal === '2099-12-31') {
      try {
        const docIdPadrao = `${safeLojaId}_${safeCod}_2099-12-31_${safeLote}`;
        if (docIdPadrao !== docId) {
          await deleteDoc(doc(db, 'estoque', docIdPadrao));
        }
        const docIdSemVal = `${safeLojaId}_${safeCod}_semval_${safeLote}`;
        if (docIdSemVal !== docId) {
          await deleteDoc(doc(db, 'estoque', docIdSemVal));
        }
      } catch (e) {}
    }

    // Busca e remove qualquer doc correspondente no Firestore caso o ID tenha sido gerado diferente
    try {
      const q = query(collection(db, 'estoque'), where('lojaId', '==', lojaId), where('codigo', '==', cleanCod));
      const snap = await getDocs(q);
      for (const d of snap.docs) {
        const data = d.data() as ItemEstoque;
        const dVal = String(data.validade || '').trim();
        const dLote = String(data.lote || '').trim();
        const mesmVal = dVal === cleanVal || (!dVal && !cleanVal);
        if (mesmVal && dLote === cleanLote) {
          await deleteDoc(d.ref);
        }
      }
    } catch (e) {
      if (lancarErro) throw primeiroErroDelete || e;
    }
    if (lancarErro && primeiroErroDelete) {
      throw primeiroErroDelete;
    }
  } catch (err) {
    console.error('Erro ao excluir item do estoque no Firestore:', err);
    if (lancarErro) throw err;
  }
}

// Delete Todos os Lotes de um Produto no Estoque de uma loja ou de todas
export async function excluirTodosLotesProdutoEstoqueFirestore(codigo: string, lojaId?: string) {
  try {
    // Limpa do buffer otimista
    itensRecemSalvosMemoria.forEach((reg, chaveCompleta) => {
      if ((!lojaId || reg.lojaId === lojaId) && reg.item.codigo === codigo) {
        itensRecemSalvosMemoria.delete(chaveCompleta);
      }
    });

    const colRef = collection(db, 'estoque');
    const q = lojaId
      ? query(colRef, where('lojaId', '==', lojaId), where('codigo', '==', codigo))
      : query(colRef, where('codigo', '==', codigo));
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      await deleteDoc(d.ref);
    }
  } catch (err) {
    console.error('Erro ao excluir todos os lotes do produto no estoque do Firestore:', err);
  }
}

// Delete Produto do Catálogo Global
export async function excluirProdutoCatalogoFirestore(codigo: string) {
  try {
    const safeCod = sanitizarIdDoc(codigo || 'semcod');
    try {
      const docGlobalRef = doc(db, 'catalogo_global', safeCod);
      await deleteDoc(docGlobalRef);
    } catch (e) {}

    // Excluir também por busca caso tenha sido salvo com ID diferente
    try {
      const qGlobal = query(collection(db, 'catalogo_global'), where('codigo', '==', codigo));
      const snapGlobal = await getDocs(qGlobal);
      for (const d of snapGlobal.docs) {
        await deleteDoc(d.ref);
      }
    } catch (e) {}
  } catch (err) {
    console.error('Erro ao excluir produto do catálogo no Firestore:', err);
  }
}

// Delete Supermercado and all linked data in Firestore
export async function excluirSupermercadoFirestore(lojaId: string) {
  try {
    const docId = sanitizarIdDoc(lojaId);

    // 1. Excluir documento do supermercado por docId sanitizado e direto
    try {
      await deleteDoc(doc(db, 'supermercados', docId));
    } catch (e) {}
    if (docId !== lojaId) {
      try {
        await deleteDoc(doc(db, 'supermercados', lojaId));
      } catch (e) {}
    }

    // 2. Excluir por query ou busca caso o documento possua docId diferente
    try {
      const snapLojas = await getDocs(query(collection(db, 'supermercados'), limit(1)));
      for (const d of snapLojas.docs) {
        const data = d.data();
        if (d.id === lojaId || d.id === docId || data.id === lojaId || data.id === docId) {
          await deleteDoc(d.ref);
        }
      }
    } catch (e) {}

    // 3. Excluir estoque vinculado à loja
    try {
      const snapEst = await getDocs(query(collection(db, 'estoque'), where('lojaId', '==', lojaId)));
      for (const d of snapEst.docs) {
        await deleteDoc(d.ref);
      }
    } catch (e) {}

    // 4. Excluir operadores vinculados à loja
    try {
      const snapOp = await getDocs(query(collection(db, 'operadores'), where('lojaId', '==', lojaId)));
      for (const d of snapOp.docs) {
        await deleteDoc(d.ref);
      }
    } catch (e) {}

    // 5. Excluir vendas vinculadas à loja
    try {
      const snapVen = await getDocs(query(collection(db, 'vendas'), where('lojaId', '==', lojaId)));
      for (const d of snapVen.docs) {
        await deleteDoc(d.ref);
      }
    } catch (e) {}

    // 6. Excluir clientes devedores vinculados à loja
    try {
      const snapDev = await getDocs(query(collection(db, 'clientes_devedores'), where('lojaId', '==', lojaId)));
      for (const d of snapDev.docs) {
        await deleteDoc(d.ref);
      }
    } catch (e) {}

    // 7. Excluir logs de auditoria vinculados à loja
    try {
      const snapLogs = await getDocs(query(collection(db, 'logs_auditoria'), where('lojaId', '==', lojaId)));
      for (const d of snapLogs.docs) {
        await deleteDoc(d.ref);
      }
    } catch (e) {}

    // 8. Excluir sessões ativas vinculadas à loja
    try {
      const snapSess = await getDocs(query(collection(db, 'sessoes_ativas'), where('lojaId', '==', lojaId)));
      for (const d of snapSess.docs) {
        await deleteDoc(d.ref);
      }
    } catch (e) {}
  } catch (err) {
    console.error('Erro ao excluir supermercado e seus registros no Firestore:', err);
  }
}

// Limpeza total de todas as lojas e dados de teste para ambiente de produção
export async function limparTodasLojasDeTesteFirestore() {
  try {
    const snapLojas = await getDocs(collection(db, 'supermercados'));
    for (const d of snapLojas.docs) {
      await deleteDoc(d.ref);
    }
    const snapEst = await getDocs(collection(db, 'estoque'));
    for (const d of snapEst.docs) {
      await deleteDoc(d.ref);
    }
    const snapOp = await getDocs(query(collection(db, 'operadores'), limit(1)));
    for (const d of snapOp.docs) {
      await deleteDoc(d.ref);
    }
    const snapVen = await getDocs(query(collection(db, 'vendas'), limit(1)));
    for (const d of snapVen.docs) {
      await deleteDoc(d.ref);
    }
    const snapDev = await getDocs(collection(db, 'clientes_devedores'));
    for (const d of snapDev.docs) {
      await deleteDoc(d.ref);
    }
  } catch (err) {
    console.error('Erro ao limpar lojas no Firestore:', err);
  }
}

// Delete Operador
export async function excluirOperadorFirestore(opId: string) {
  try {
    const docId = sanitizarIdDoc(opId);
    const docRef = doc(db, 'operadores', docId);
    await deleteDoc(docRef);
  } catch (err) {
    console.error('Erro ao excluir operador no Firestore:', err);
  }
}

// Save or Update Cliente Devedor
export async function salvarClienteDevedorFirestore(cliente: ClienteDevedor, lancarErro: boolean = false) {
  try {
    const docId = sanitizarIdDoc(cliente.id);
    const docRef = doc(db, 'clientes_devedores', docId);
    await setDoc(docRef, limparUndefined(cliente), { merge: true });
  } catch (err) {
    console.error('Erro ao salvar cliente devedor no Firestore:', err);
    if (lancarErro) throw err;
  }
}

// Delete Cliente Devedor
export async function excluirClienteDevedorFirestore(clienteId: string) {
  try {
    const docId = sanitizarIdDoc(clienteId);
    const docRef = doc(db, 'clientes_devedores', docId);
    await deleteDoc(docRef);
  } catch (err) {
    console.error('Erro ao excluir cliente devedor no Firestore:', err);
  }
}

// Save or Update Despesa / Boleto da Loja (replace completo para limpar campos opcionais ao reabrir)
export async function salvarDespesaLojaFirestore(despesa: DespesaLoja) {
  try {
    const docId = sanitizarIdDoc(despesa.id);
    const docRef = doc(db, 'despesas_loja', docId);
    await setDoc(docRef, limparUndefined(despesa));
  } catch (err) {
    console.error('Erro ao salvar despesa/boleto no Firestore:', err);
  }
}

// Delete Despesa / Boleto da Loja
export async function excluirDespesaLojaFirestore(despesaId: string) {
  try {
    const docId = sanitizarIdDoc(despesaId);
    const docRef = doc(db, 'despesas_loja', docId);
    await deleteDoc(docRef);
  } catch (err) {
    console.error('Erro ao excluir despesa/boleto no Firestore:', err);
  }
}

// Save Audit Log to Firestore (Append-Only / Imutável)
export async function salvarLogAuditoriaFirestore(log: {
  id: string;
  lojaId: string;
  operadorId: string;
  operadorNome: string;
  acao: string;
  detalhes: string;
  dataHora: string;
}) {
  try {
    const safeId = sanitizarIdDoc(log.id || 'log_' + Date.now());
    const docRef = doc(db, 'logs_auditoria', safeId);
    await setDoc(docRef, {
      ...limparUndefined(log),
      timestamp: Date.now(),
      createdAt: new Date().toISOString(),
    }, { merge: true });
  } catch (err) {
    console.warn('Aviso ao salvar log de auditoria no Firestore:', err);
  }
}

// Real-time listener for Audit Logs (carrega todos os logs da loja e ordena do mais recente para o mais antigo)
export function subscribeLogsAuditoria(lojaId: string, callback: (logs: any[]) => void) {
  const colRef = collection(db, 'logs_auditoria');
  const q = query(colRef, where('lojaId', '==', lojaId));
  return onSnapshot(
    q,
    (snapshot) => {
      const logs: any[] = [];
      snapshot.forEach((docSnap) => {
        logs.push({ id: docSnap.id, ...docSnap.data() });
      });
      logs.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      callback(logs);
    },
    (_err) => {
      // Silent fallback
    }
  );
}

// Buffer em memória e listeners para Pedidos de Delivery (sincronização instantânea entre cliente, caixa e motoboy)
const pedidosRecemSalvosMemoria = new Map<string, { pedido: PedidoDelivery; lojaId: string; timestamp: number }>();
const pedidosListenersPorLoja = new Map<string, Set<(pedidos: PedidoDelivery[]) => void>>();

function notificarListenersPedidosDeliveryImediato(lojaId: string) {
  const listeners = pedidosListenersPorLoja.get(lojaId);
  if (!listeners || listeners.size === 0) return;

  try {
    const salvo = localStorage.getItem(`pedidos_delivery_${lojaId}`);
    if (!salvo) return;
    const parsed = JSON.parse(salvo);
    if (!Array.isArray(parsed)) return;
    const ordenados = [...parsed].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    listeners.forEach((cb) => {
      try {
        cb(ordenados);
      } catch (e) {}
    });
  } catch (e) {}
}

export async function salvarPedidoDeliveryFirestore(pedido: PedidoDelivery) {
  try {
    const lojaId = String(pedido.lojaId || 'loja_matriz_01').trim();
    const pedidoLimpo: PedidoDelivery = {
      ...pedido,
      lojaId,
    };

    pedidosRecemSalvosMemoria.set(pedidoLimpo.id, {
      pedido: pedidoLimpo,
      lojaId,
      timestamp: Date.now(),
    });

    // Atualiza localStorage da loja e do motoboy imediatamente
    try {
      const salvo = localStorage.getItem(`pedidos_delivery_${lojaId}`);
      const listaAtual: PedidoDelivery[] = salvo ? JSON.parse(salvo) : [];
      if (Array.isArray(listaAtual)) {
        const idx = listaAtual.findIndex((p) => p && p.id === pedidoLimpo.id);
        if (idx !== -1) {
          listaAtual[idx] = pedidoLimpo;
        } else {
          listaAtual.unshift(pedidoLimpo);
        }
        listaAtual.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        safeLocalStorageSet(`pedidos_delivery_${lojaId}`, JSON.stringify(listaAtual));
      }
      if (pedidoLimpo.numeroPedido) {
        safeLocalStorageSet(`motoboy_pedido_${pedidoLimpo.numeroPedido}`, JSON.stringify(pedidoLimpo));
      }
      notificarListenersPedidosDeliveryImediato(lojaId);
    } catch (e) {}

    const docId = sanitizarIdDoc(pedidoLimpo.id);
    const docRef = doc(db, 'pedidos_delivery', docId);
    const payloadFirestore = sanitizarPedidoDeliveryParaFirestore(pedidoLimpo);
    await setDoc(docRef, limparUndefined(payloadFirestore), { merge: true });
  } catch (err) {
    console.warn('Aviso ao salvar pedido de delivery no Firestore (mantido localmente):', err);
  }
}

export async function buscarPedidoDeliveryPorTokenFirestore(
  numeroPedido: string,
  motoboyToken: string
): Promise<PedidoDelivery | null> {
  if (!numeroPedido || !motoboyToken) return null;
  try {
    const q = query(
      collection(db, 'pedidos_delivery'),
      where('motoboyToken', '==', motoboyToken.trim()),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const ped = snap.docs[0].data() as PedidoDelivery;
    const pedNumStr = String(ped.numeroPedido ?? '').trim();
    const alvoStr = String(numeroPedido).trim();
    const igual =
      pedNumStr === alvoStr ||
      (/^\d+$/.test(pedNumStr) && /^\d+$/.test(alvoStr) && Number(pedNumStr) === Number(alvoStr));
    if (!igual) return null;
    return ped;
  } catch {
    return null;
  }
}

export function subscribePedidosDelivery(
  lojaId: string,
  callback: (pedidos: PedidoDelivery[]) => void,
  onErro?: (err: any) => void
) {
  if (!lojaId) return () => {};

  if (!pedidosListenersPorLoja.has(lojaId)) {
    pedidosListenersPorLoja.set(lojaId, new Set());
  }
  pedidosListenersPorLoja.get(lojaId)!.add(callback);

  const colRef = collection(db, 'pedidos_delivery');
  // Limita aos 50 pedidos mais recentes da loja (ordenados do mais novo ao mais antigo)
  const qOrdenada = query(colRef, where('lojaId', '==', lojaId), orderBy('timestamp', 'desc'), limit(50));
  const qFallback = query(colRef, where('lojaId', '==', lojaId), limit(50));

  let unsubAtual: (() => void) | null = null;
  let cancelado = false;

  const assinarQuery = (qAtual: any, permitirFallbackSemIndice: boolean) => {
    return onSnapshot(
      qAtual,
      (snapshot: any) => {
        const agora = Date.now();
        const listaRemota: PedidoDelivery[] = [];
        snapshot.forEach((docSnap: any) => {
          const p = { id: docSnap.id, ...docSnap.data() } as PedidoDelivery;
          if (p && p.id && p.itens) {
            listaRemota.push(p);
          }
        });

        let listaLocal: PedidoDelivery[] = [];
        try {
          const salvo = localStorage.getItem(`pedidos_delivery_${lojaId}`);
          if (salvo) {
            const parsed = JSON.parse(salvo);
            if (Array.isArray(parsed)) listaLocal = parsed;
          }
        } catch (e) {}

        const mapaPedidos = new Map<string, PedidoDelivery>();

        // 1. Mantém pedidos locais (ex: criados offline ou seed inicial)
        listaLocal.forEach((p) => {
          if (p && p.id) {
            mapaPedidos.set(p.id, p);
          }
        });

        // 2. Sobrescreve com dados em tempo real da nuvem (Firestore)
        listaRemota.forEach((remoto) => {
          const recemSalvo = pedidosRecemSalvosMemoria.get(remoto.id);
          const base = recemSalvo && agora - recemSalvo.timestamp < 10000 ? recemSalvo.pedido : remoto;
          mapaPedidos.set(remoto.id, base);
          if (base.numeroPedido) {
            try {
              safeLocalStorageSet(`motoboy_pedido_${base.numeroPedido}`, JSON.stringify(base));
            } catch (e) {}
          }
        });

        // 3. Garante que qualquer pedido recém-criado em memória ainda em trânsito esteja na lista
        pedidosRecemSalvosMemoria.forEach((reg) => {
          if (reg.lojaId === lojaId && agora - reg.timestamp < 30000 && !mapaPedidos.has(reg.pedido.id)) {
            mapaPedidos.set(reg.pedido.id, reg.pedido);
          }
        });

        const listaFinal = Array.from(mapaPedidos.values()).sort(
          (a, b) => (b.timestamp || 0) - (a.timestamp || 0)
        );

        if (listaFinal.length > 0) {
          try {
            safeLocalStorageSet(`pedidos_delivery_${lojaId}`, JSON.stringify(listaFinal));
          } catch (e) {}
        }

        callback(listaFinal);
      },
      (err: any) => {
        if (permitirFallbackSemIndice && err?.code === 'failed-precondition' && !cancelado) {
          console.warn('[Firestore] Índice composto de pedidos_delivery ausente; ativando fallback temporário.');
          unsubAtual = assinarQuery(qFallback, false);
          return;
        }
        console.error('[Firestore] Erro em subscribePedidosDelivery:', err?.code || err?.message || err);
        onErro?.(err);
        try {
          const salvo = localStorage.getItem(`pedidos_delivery_${lojaId}`);
          if (salvo) {
            const parsed = JSON.parse(salvo);
            if (Array.isArray(parsed)) {
              callback(parsed.sort((a: PedidoDelivery, b: PedidoDelivery) => (b.timestamp || 0) - (a.timestamp || 0)));
            }
          }
        } catch (e) {}
      }
    );
  };

  unsubAtual = assinarQuery(qOrdenada, true);

  return () => {
    cancelado = true;
    const set = pedidosListenersPorLoja.get(lojaId);
    if (set) {
      set.delete(callback);
    }
    unsubAtual?.();
  };
}

/**
 * Escuta em tempo real APENAS um único pedido específico (Ultra-econômico: gasta exatamente 1 leitura).
 * Usado pelo cardápio do cliente durante a tela de rastreio para acompanhar o status (preparo, motoboy, entrega)
 * sem precisar baixar ou monitorar os pedidos de todos os outros clientes da loja!
 */
export function subscribePedidoIndividual(pedidoId: string, callback: (pedido: PedidoDelivery) => void) {
  if (!pedidoId) return () => {};
  const docId = sanitizarIdDoc(pedidoId);
  const docRef = doc(db, 'pedidos_delivery', docId);

  return onSnapshot(
    docRef,
    (docSnap) => {
      if (docSnap.exists()) {
        const p = { id: docSnap.id, ...docSnap.data() } as PedidoDelivery;
        callback(p);
      }
    },
    (err) => {
      console.warn('Aviso no monitoramento de pedido individual:', err);
    }
  );
}

// Seed Initial Data into Firestore if collections are empty
export async function inicializarDadosIniciaisFirestore(
  lojasIniciais: Supermercado[],
  catalogoInicial: ProdutoCatalogo[],
  operadoresIniciais: OperadorCaixa[],
  vendasIniciais: Venda[],
  estoqueInicial?: ItemEstoque[],
  devedoresIniciais?: ClienteDevedor[]
) {
  try {
    // 1. Supermercados
    const snapLojas = await getDocs(collection(db, 'supermercados'));
    if (snapLojas.empty && lojasIniciais.length > 0) {
      for (const l of lojasIniciais) {
        await salvarSupermercadoFirestore(l);
      }
    }

    // 2. Catálogo Global de Produtos
    const snapCat = await getDocs(query(collection(db, 'catalogo_global'), limit(1)));
    if (snapCat.empty && catalogoInicial.length > 0) {
      for (const p of catalogoInicial) {
        await salvarProdutoCatalogoFirestore(p);
      }
    }

    // 3. Operadores de Caixa
    const snapOp = await getDocs(collection(db, 'operadores'));
    if (snapOp.empty && operadoresIniciais.length > 0) {
      for (const o of operadoresIniciais) {
        await salvarOperadorFirestore(o);
      }
    }

    // 4. Vendas
    const snapVen = await getDocs(collection(db, 'vendas'));
    if (snapVen.empty && vendasIniciais.length > 0) {
      for (const v of vendasIniciais) {
        await salvarVendaFirestore(v);
      }
    }

    // 5. Estoque
    if (estoqueInicial && estoqueInicial.length > 0) {
      const snapEst = await getDocs(collection(db, 'estoque'));
      if (snapEst.empty) {
        for (const item of estoqueInicial) {
          await salvarItemEstoqueFirestore(item, item.lojaId || lojasIniciais[0]?.id || 'loja_central');
        }
      }
    }

    // 6. Clientes Devedores
    if (devedoresIniciais && devedoresIniciais.length > 0) {
      const snapDev = await getDocs(collection(db, 'clientes_devedores'));
      if (snapDev.empty) {
        for (const c of devedoresIniciais) {
          await salvarClienteDevedorFirestore(c);
        }
      }
    }
  } catch (err) {
    console.warn('Aviso na inicializacao dos dados padrao Firestore:', err);
  }
}

// Migração completa de todos os cadastros e dados locais para o novo banco de dados Firestore
export async function migrarTodosCadastrosParaNovoBanco(params: {
  supermercados: Supermercado[];
  catalogo: ProdutoCatalogo[];
  estoque: ItemEstoque[];
  operadores: OperadorCaixa[];
  vendas: Venda[];
  clientesDevedores: ClienteDevedor[];
}): Promise<{ sucesso: boolean; totalItens: number; detalhe: string }> {
  try {
    let count = 0;

    // Supermercados
    for (const loja of params.supermercados) {
      await salvarSupermercadoFirestore(loja);
      count++;
    }

    // Catálogo
    for (const prod of params.catalogo) {
      await salvarProdutoCatalogoFirestore(prod);
      count++;
    }

    // Estoque
    for (const item of params.estoque) {
      await salvarItemEstoqueFirestore(item, item.lojaId || params.supermercados[0]?.id || 'loja_central');
      count++;
    }

    // Operadores
    for (const op of params.operadores) {
      await salvarOperadorFirestore(op);
      count++;
    }

    // Vendas
    for (const venda of params.vendas) {
      await salvarVendaFirestore(venda);
      count++;
    }

    // Clientes Fiado / Devedores
    for (const dev of params.clientesDevedores) {
      await salvarClienteDevedorFirestore(dev);
      count++;
    }

    return {
      sucesso: true,
      totalItens: count,
      detalhe: `${count} registros migrados com sucesso para o banco appestoqueprodutos-bb92d!`,
    };
  } catch (err) {
    console.error('Erro na migracao para o novo banco:', err);
    return {
      sucesso: false,
      totalItens: 0,
      detalhe: `Erro ao migrar dados: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

// Migração Automática Direta (Já finalizada - credenciais removidas por segurança)
export async function migrarDiretamenteDoBancoAntigoParaNovo(): Promise<{
  sucesso: boolean;
  totalMigrado: number;
  detalhe: string;
  resumo: Record<string, number>;
}> {
  return {
    sucesso: true,
    totalMigrado: 0,
    detalhe: 'Banco de dados principal ativo e sincronizado no projeto appestoqueprodutos-bb92d.',
    resumo: {},
  };
}

// Retorna a contagem exata e oficial de produtos do catálogo no Firestore gastando apenas 1 única leitura
export async function obterQuantidadeTotalCatalogoFirestore(): Promise<number> {
  try {
    const snap = await getCountFromServer(collection(db, 'catalogo_global'));
    const total = snap.data().count;
    if (typeof total === 'number' && total > 0) {
      return total;
    }
  } catch (e) {
    console.warn('Aviso ao consultar contagem do catálogo:', e);
  }
  return 14207;
}

// =========================================================================
// CONFIGURAÇÕES DE DELIVERY (SINCRONIZAÇÃO EM TEMPO REAL LOJA E CLIENTE)
// =========================================================================

export async function salvarConfigDeliveryFirestore(
  lojaId: string,
  config: ConfiguracaoDelivery,
  opcoes?: { espelharLoja?: boolean }
) {
  const cleanLojaId = sanitizarIdDoc(lojaId || 'loja_matriz_01');
  if (!cleanLojaId) return;

  // Atualiza cache local instantâneo apenas quando há payload completo ou mesclando com o cache existente
  try {
    const rawExistente = localStorage.getItem(`config_delivery_${cleanLojaId}`);
    if (rawExistente) {
      const merged = { ...JSON.parse(rawExistente), ...limparUndefined(config) };
      safeLocalStorageSet(`config_delivery_${cleanLojaId}`, JSON.stringify(merged));
    } else if (config && (config.taxaEntregaFixa !== undefined || config.horarioAbertura !== undefined)) {
      safeLocalStorageSet(`config_delivery_${cleanLojaId}`, JSON.stringify(config));
    }
  } catch {}

  try {
    const docRef = doc(db, 'config_delivery', cleanLojaId);
    await setDoc(docRef, limparUndefined(config), { merge: true });
  } catch (err: any) {
    console.warn('Aviso ao salvar config de delivery no Firestore (mantido localmente):', err);
  }

  // Apenas o ID real da loja deve espelhar campos no doc existente de 'supermercados'/'lojas_publico'.
  // Nunca criar documentos por slug (o que geraria documentos fantasmas sem nome/tokens).
  if (opcoes?.espelharLoja === false) {
    return;
  }

  try {
    // Espelha no documento da loja em 'supermercados' e 'lojas_publico' usando updateDoc
    // para atualizar apenas documentos existentes sem jamais criar documento fantasma.
    const temDadosEspelho =
      config.taxaEntregaFixa !== undefined ||
      config.tempoMinimoMinutos !== undefined ||
      config.tempoMaximoMinutos !== undefined ||
      Array.isArray(config.taxasBairro) ||
      Boolean(config.enderecoLoja);
    if (!temDadosEspelho) {
      return;
    }
    const enderecoObj = config.enderecoLoja;
    const enderecoFormatado =
      enderecoObj && (enderecoObj.rua || enderecoObj.bairro || enderecoObj.cidade)
        ? [
            [enderecoObj.rua, enderecoObj.numero].filter(Boolean).join(', '),
            enderecoObj.bairro,
            enderecoObj.cidade,
          ]
            .filter(Boolean)
            .join(' - ')
        : undefined;
    const dadosEspelho = limparUndefined({
      ...(config.taxaEntregaFixa !== undefined ? { taxa_entrega: config.taxaEntregaFixa } : {}),
      ...(config.tempoMinimoMinutos !== undefined || config.tempoMaximoMinutos !== undefined
        ? { tempo_estimado_entrega: `${config.tempoMinimoMinutos || 25}-${config.tempoMaximoMinutos || 45} min` }
        : {}),
      taxas_bairro: Array.isArray(config.taxasBairro) ? config.taxasBairro : undefined,
      ...(enderecoFormatado ? { endereco: enderecoFormatado } : {}),
      ...(enderecoObj?.cidade ? { cidade: enderecoObj.cidade } : {}),
    });
    if (Object.keys(dadosEspelho).length === 0) {
      return;
    }
    const superRef = doc(db, 'supermercados', cleanLojaId);
    await updateDoc(superRef, dadosEspelho).catch(() => {});
    const pubRef = doc(db, 'lojas_publico', cleanLojaId);
    await updateDoc(pubRef, dadosEspelho).catch(() => {});
  } catch (err: any) {
    console.warn('Aviso ao espelhar config de delivery em supermercados/lojas_publico:', err);
  }
}

export function subscribeConfigDelivery(
  lojaId: string,
  callback: (config: ConfiguracaoDelivery) => void
) {
  const cleanLojaId = sanitizarIdDoc(lojaId || 'loja_matriz_01');
  if (!cleanLojaId) return () => {};

  const docRef = doc(db, 'config_delivery', cleanLojaId);

  return onSnapshot(
    docRef,
    (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as ConfiguracaoDelivery;
        if (data) {
          safeLocalStorageSet(`config_delivery_${cleanLojaId}`, JSON.stringify(data));
          callback(data);
          return;
        }
      }

      // Se não existe na nuvem mas existe no localStorage, faz o seed para a nuvem
      try {
        const salvo = localStorage.getItem(`config_delivery_${cleanLojaId}`);
        if (salvo) {
          const parsed = JSON.parse(salvo);
          salvarConfigDeliveryFirestore(cleanLojaId, parsed, { espelharLoja: false }).catch(() => {});
          callback(parsed);
        }
      } catch (e) {}
    },
    (_err) => {
      // Fallback offline
      try {
        const salvo = localStorage.getItem(`config_delivery_${cleanLojaId}`);
        if (salvo) {
          callback(JSON.parse(salvo));
        }
      } catch (e) {}
    }
  );
}

// Verifica na nuvem se a conta já aceitou o Termo de Uso (evita reaparecer ao trocar de aparelho/limpar cache)
export async function verificarTermoAceitoFirestore(idContaLogin: string): Promise<boolean> {
  try {
    const cleanId = sanitizarIdDoc(idContaLogin);
    const snap = await getDoc(doc(db, 'termos_concordancia', cleanId));
    if (snap.exists()) {
      const data = snap.data();
      return Boolean(data?.aceitou);
    }
  } catch {}
  return false;
}

// Registra o aceite do Termo de Uso na nuvem (1 vez por conta)
export async function salvarTermoAceitoFirestore(idContaLogin: string, registro: Record<string, any>): Promise<void> {
  try {
    const cleanId = sanitizarIdDoc(idContaLogin);
    await setDoc(doc(db, 'termos_concordancia', cleanId), {
      ...registro,
      idContaLogin: cleanId,
      aceitou: true,
      atualizadoEm: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('Aviso: Não foi possível gravar o aceite do termo no Firestore:', err);
  }
}

// =========================================================================
// COMANDAS / MESAS DE CONSUMO LOCAL
// =========================================================================

export async function salvarComandaLocalFirestore(comanda: ComandaLocal): Promise<void> {
  try {
    const cleanId = sanitizarIdDoc(comanda.id);
    await setDoc(doc(db, 'comandas_locais', cleanId), limparUndefined(comanda), { merge: true });
  } catch (err) {
    console.warn('Aviso ao salvar comanda local no Firestore (mantida localmente):', err);
  }
}

export function subscribeComandasLocais(lojaId: string, callback: (comandas: ComandaLocal[]) => void) {
  if (!lojaId) return () => {};
  const q = query(collection(db, 'comandas_locais'), where('lojaId', '==', lojaId));
  return onSnapshot(
    q,
    (snapshot) => {
      const lista: ComandaLocal[] = [];
      snapshot.forEach((docSnap) => {
        const c = { id: docSnap.id, ...docSnap.data() } as ComandaLocal;
        if (c && c.id) lista.push(c);
      });
      lista.sort((a, b) => new Date(b.abertaEm).getTime() - new Date(a.abertaEm).getTime());
      safeLocalStorageSet(`comandas_locais_${lojaId}`, JSON.stringify(lista));
      callback(lista);
    },
    () => {
      try {
        const salvo = localStorage.getItem(`comandas_locais_${lojaId}`);
        if (salvo) {
          const parsed = JSON.parse(salvo);
          if (Array.isArray(parsed)) callback(parsed);
        }
      } catch {}
    }
  );
}

// =========================================================================
// ORÇAMENTOS DA LOJA (substitui Comandas em lojas de Utilidades do Lar)
// =========================================================================

export async function salvarOrcamentoFirestore(orcamento: Orcamento): Promise<void> {
  try {
    const cleanId = sanitizarIdDoc(orcamento.id);
    await setDoc(doc(db, 'orcamentos_loja', cleanId), limparUndefined(orcamento), { merge: true });
  } catch (err) {
    console.warn('Aviso ao salvar orçamento no Firestore (mantido localmente):', err);
  }
}

export function subscribeOrcamentos(lojaId: string, callback: (orcamentos: Orcamento[]) => void) {
  if (!lojaId) return () => {};
  const q = query(collection(db, 'orcamentos_loja'), where('lojaId', '==', lojaId));
  return onSnapshot(
    q,
    (snapshot) => {
      const lista: Orcamento[] = [];
      snapshot.forEach((docSnap) => {
        const o = { ...docSnap.data(), id: docSnap.id } as Orcamento;
        if (o && o.id) lista.push(o);
      });
      lista.sort((a, b) => (b.criadoEm || 0) - (a.criadoEm || 0));
      safeLocalStorageSet(`orcamentos_loja_${lojaId}`, JSON.stringify(lista));
      callback(lista);
    },
    () => {
      try {
        const salvo = localStorage.getItem(`orcamentos_loja_${lojaId}`);
        if (salvo) {
          const parsed = JSON.parse(salvo);
          if (Array.isArray(parsed)) callback(parsed);
        }
      } catch {}
    }
  );
}

// =========================================================================
// CONVERSÃO SEGURA DE PRODUTO DA LOJA PARA "SEM CÓDIGO DE BARRAS" (MASTER)
// =========================================================================

export async function buscarEstoqueLojaMasterFirestore(lojaId: string): Promise<ItemEstoque[]> {
  const cleanLojaId = String(lojaId || '').trim();
  if (!cleanLojaId) return [];

  const lerLocal = (): ItemEstoque[] => {
    try {
      const raw = localStorage.getItem(`estoque_${cleanLojaId}`);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((x) => x && (x.codigo || x.codigo_barras)).map(sanitizarItemEstoque)
        : [];
    } catch {
      return [];
    }
  };

  try {
    const q = query(collection(db, 'estoque'), where('lojaId', '==', cleanLojaId));
    const snap = await getDocs(q);
    const itens: ItemEstoque[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as ItemEstoque;
      if (d && (d.codigo || d.codigo_barras)) {
        itens.push({ ...sanitizarItemEstoque(d), firestoreDocId: docSnap.id });
      }
    });
    if (itens.length > 0) {
      safeLocalStorageSet(`estoque_${cleanLojaId}`, JSON.stringify(itens));
      return itens;
    }
    return lerLocal();
  } catch (err) {
    console.warn('Aviso ao buscar estoque da loja no Firestore (usando cache local):', err);
    return lerLocal();
  }
}

export async function diagnosticarUsoCodigoOutrasLojasFirestore(
  codigo: string,
  lojaAtualId?: string
): Promise<{ outrasLojasIds: string[]; todasLojasComCodigo: string[] }> {
  const cleanCod = String(codigo || '').trim();
  const cleanLojaAtual = String(lojaAtualId || '').trim();
  if (!cleanCod) return { outrasLojasIds: [], todasLojasComCodigo: [] };

  try {
    const snap = await getDocs(query(collection(db, 'estoque'), where('codigo', '==', cleanCod)));
    const todasSet = new Set<string>();
    snap.forEach((d) => {
      const lId = String((d.data() as ItemEstoque)?.lojaId || '').trim();
      if (lId) todasSet.add(lId);
    });
    const todasLojasComCodigo = Array.from(todasSet);
    const outrasLojasIds = todasLojasComCodigo.filter((id) => id !== cleanLojaAtual);
    return { outrasLojasIds, todasLojasComCodigo };
  } catch {
    return { outrasLojasIds: [], todasLojasComCodigo: [] };
  }
}

export async function converterProdutoLojaParaSemCodigoBarrasFirestore(params: {
  lojaId: string;
  codigoOrigem: string;
  codigoDestino: string;
  mesclarNoDestino?: boolean;
  estoqueIlimitado?: boolean;
  categoria?: string;
  marca?: string;
  nome?: string;
  removerDoCatalogoGlobalSeSemUso?: boolean;
}): Promise<{
  estoqueAtualizado: ItemEstoque[];
  qtdLotesConvertidos: number;
  removidoCatalogoGlobal: boolean;
}> {
  const lojaId = String(params.lojaId || '').trim();
  const codigoOrigem = String(params.codigoOrigem || '').trim();
  const codigoDestino = String(params.codigoDestino || '').trim();
  if (!lojaId || !codigoOrigem || !codigoDestino) {
    throw new Error('Loja, código atual e código interno de destino são obrigatórios.');
  }

  const estoqueAtualLoja = await buscarEstoqueLojaMasterFirestore(lojaId);
  const { estoqueAtualizado, lotesOriginaisRemovidos, lotesConvertidosSalvos } =
    montarEstoqueConvertidoSemCodigoBarras(estoqueAtualLoja, {
      codigoOrigem,
      codigoDestino,
      mesclarNoDestino: params.mesclarNoDestino,
      estoqueIlimitado: params.estoqueIlimitado,
      categoria: params.categoria,
      marca: params.marca,
      nome: params.nome,
      lojaId,
    });

  // 1. Excluir TODOS os documentos antigos do código original no Firestore e limpar cache otimista
  for (const loteAntigo of lotesOriginaisRemovidos) {
    await excluirItemEstoqueFirestore(
      loteAntigo.codigo,
      loteAntigo.validade,
      loteAntigo.lote || '',
      lojaId
    );
    if (loteAntigo.firestoreDocId) {
      await deleteDoc(doc(db, 'estoque', loteAntigo.firestoreDocId)).catch(() => {});
    }
  }
  await excluirTodosLotesProdutoEstoqueFirestore(codigoOrigem, lojaId).catch(() => {});

  // 2. Gravar os itens convertidos (com firestoreDocId limpo e sem codigo_barras)
  for (const loteNovo of lotesConvertidosSalvos) {
    await salvarItemEstoqueFirestore(loteNovo, lojaId);
  }

  // 3. Persistir lista final deduplicada no cache local e notificar listeners da loja
  safeLocalStorageSet(`estoque_${lojaId}`, JSON.stringify(estoqueAtualizado));
  notificarListenersEstoqueImediato(lojaId);

  // 4. Atualizar lista de ocultos do cardápio caso o código antigo estivesse oculto
  if (codigoOrigem !== codigoDestino) {
    try {
      const safeLojaId = sanitizarIdDoc(lojaId);
      let cfg: ConfiguracaoDelivery | null = null;
      const rawCfg = localStorage.getItem(`config_delivery_${safeLojaId}`);
      if (rawCfg) {
        cfg = JSON.parse(rawCfg) as ConfiguracaoDelivery;
      } else {
        const cfgSnap = await getDoc(doc(db, 'config_delivery', safeLojaId));
        if (cfgSnap.exists()) cfg = cfgSnap.data() as ConfiguracaoDelivery;
      }
      if (cfg && Array.isArray(cfg.codigosOcultosCardapio)) {
        const { atualizado, alterou } = atualizarCodigosOcultosCardapio(
          cfg.codigosOcultosCardapio,
          codigoOrigem,
          codigoDestino
        );
        if (alterou) {
          await salvarConfigDeliveryFirestore(lojaId, {
            ...cfg,
            codigosOcultosCardapio: atualizado,
          });
        }
      }
    } catch (err) {
      console.warn('Aviso ao atualizar códigos ocultos do cardápio após conversão:', err);
    }
  }

  // 5. Se solicitado e nenhuma outra loja usar o código antigo, remover do Catálogo Global Master
  let removidoCatalogoGlobal = false;
  if (params.removerDoCatalogoGlobalSeSemUso) {
    try {
      const diag = await diagnosticarUsoCodigoOutrasLojasFirestore(codigoOrigem, lojaId);
      if (diag.outrasLojasIds.length === 0) {
        await excluirProdutoCatalogoFirestore(codigoOrigem);
        removidoCatalogoGlobal = true;
      }
    } catch (err) {
      console.warn('Aviso ao limpar código antigo do catálogo global:', err);
    }
  }

  return {
    estoqueAtualizado,
    qtdLotesConvertidos: lotesConvertidosSalvos.length,
    removidoCatalogoGlobal,
  };
}
