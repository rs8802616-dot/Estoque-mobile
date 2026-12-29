import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BellRing,
  Bike,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Crown,
  FileCheck2,
  Lock,
  Package,
  QrCode,
  Rocket,
  ScanBarcode,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Tag,
  Users,
  UtensilsCrossed,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react';
import { PermissoesLoja, PermissoesOperador, SegmentoLoja, SessaoUsuario } from '../types';
import { useVoltarHierarquico } from '../hooks/useVoltarHierarquico';
import { correspondeBusca } from '../utils/buscaUtils';

interface ManualUsuarioModalProps {
  visivel: boolean;
  onFechar: () => void;
  perfilAtivo?: 'dona_app' | 'admin_loja' | 'caixa';
  sessao?: SessaoUsuario | null;
  permissoesOperador?: PermissoesOperador;
  permissoesLoja?: PermissoesLoja;
  segmentoLoja?: SegmentoLoja;
  cargoOperador?: string;
  nomeLoja?: string;
  nomeOperador?: string;
}

interface TopicoManual {
  id: string;
  passoNumero: number;
  icone: React.ReactNode;
  titulo: string;
  tituloCurto: string;
  categoria: string;
  destaque?: string;
  keywords: string;
  badgeNovo?: boolean;
  conteudo: React.ReactNode;
}

export const ManualUsuarioModal: React.FC<ManualUsuarioModalProps> = ({
  visivel,
  onFechar,
  perfilAtivo,
  sessao,
  permissoesOperador,
  permissoesLoja,
  segmentoLoja,
  cargoOperador,
  nomeLoja,
  nomeOperador,
}) => {
  const ehFood = segmentoLoja === 'food_service';
  const [termoBusca, setTermoBusca] = useState('');
  const [topicoSelecionadoId, setTopicoSelecionadoId] = useState<string>(
    ehFood ? 'food_visao_geral' : 'guia_inicial_fluxo'
  );
  const conteudoScrollRef = useRef<HTMLDivElement | null>(null);

  const tipoUsuario = perfilAtivo || sessao?.tipo || 'caixa';
  const isDono = tipoUsuario === 'dona_app';
  const isAdminLoja = tipoUsuario === 'admin_loja';

  useEffect(() => {
    if (visivel) {
      setTopicoSelecionadoId(ehFood ? 'food_visao_geral' : 'guia_inicial_fluxo');
      setTermoBusca('');
    }
  }, [visivel, ehFood]);

  const topicos = useMemo<TopicoManual[]>(() => {
    const lista: TopicoManual[] = [];
    let contador = 1;

    if (ehFood) {
      const podeMesas =
        isDono ||
        isAdminLoja ||
        (permissoesOperador?.acessar_mesas !== undefined
          ? permissoesOperador.acessar_mesas
          : cargoOperador === 'Garçom' || permissoesOperador?.vender !== false);
      const podeKds =
        isDono ||
        isAdminLoja ||
        (permissoesOperador?.acessar_cozinha_kds !== undefined
          ? permissoesOperador.acessar_cozinha_kds
          : cargoOperador === 'Cozinha (KDS)' || permissoesOperador?.vender !== false);
      const podeCaixaFood =
        isDono ||
        isAdminLoja ||
        (permissoesOperador?.acessar_caixa_food !== undefined
          ? permissoesOperador.acessar_caixa_food
          : cargoOperador !== 'Garçom' && cargoOperador !== 'Cozinha (KDS)');
      const podeCardapio =
        isDono || isAdminLoja || Boolean(permissoesOperador?.cadastrar_produtos);
      const podeInsumos =
        isDono ||
        isAdminLoja ||
        Boolean(permissoesOperador?.gerenciar_insumos_food || permissoesOperador?.cadastrar_produtos);
      const podeDeliveryFood =
        isDono ||
        isAdminLoja ||
        Boolean(permissoesOperador?.gerenciar_delivery || permissoesOperador?.gerenciar_aparencia_food);
      const podeBiEquipe =
        isDono ||
        isAdminLoja ||
        Boolean(
          permissoesOperador?.ver_graficos ||
            permissoesOperador?.ver_relatorios ||
            permissoesOperador?.gerenciar_equipe
        );

      lista.push({
        id: 'food_visao_geral',
        passoNumero: contador++,
        icone: <Rocket size={16} />,
        titulo: 'Fluxo Completo do Módulo Lanches',
        tituloCurto: 'Visão Geral',
        categoria: 'Primeiros Passos',
        destaque: 'Mesas → Cozinha (KDS) → Caixa → Cardápio Digital',
        keywords: 'inicio fluxo lanches pizzaria hamburgueria acai mesas cozinha caixa delivery',
        conteudo: (
          <div className="space-y-4 text-sm text-slate-700">
            <p className="leading-relaxed m-0">
              O módulo de <strong>Lanches / Pizzaria / Hamburgueria / Açaiteria</strong> organiza toda a operação em 4 telas rápidas no topo:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4 space-y-1">
                <div className="font-black text-red-900">01 MESAS — Salão &amp; Garçom</div>
                <p className="m-0 text-red-950/85 leading-relaxed">
                  Abra comandas, controle mesas reservadas, lance pedidos em lote com carrinho de revisão e envie direto para a cozinha.
                </p>
              </div>
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-1">
                <div className="font-black text-amber-900">02 COZINHA — Painel KDS ao Vivo</div>
                <p className="m-0 text-amber-950/85 leading-relaxed">
                  Fila em tempo real com Mesas, Balcão e Delivery, alerta sonoro, timer automático e ticket térmico de produção sem preços.
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-1">
                <div className="font-black text-emerald-900">03 CAIXA — Fechamento &amp; Balcão</div>
                <p className="m-0 text-emerald-950/85 leading-relaxed">
                  Feche contas com divisão (Integral, Por Pessoas ou Por Itens), Taxa 10%, desconto com justificativa, Fiado e Pedido no Balcão com resumo fixo.
                </p>
              </div>
              <div className="rounded-2xl border border-purple-200 bg-purple-50/70 p-4 space-y-1">
                <div className="font-black text-purple-900">04 ADMIN — Cardápio, Insumos &amp; BI</div>
                <p className="m-0 text-purple-950/85 leading-relaxed">
                  Cadastre pizzas (1 ou 2 sabores), lanches, açaí, bordas, tamanhos com fatias, insumos, gráficos de pico e aparência do cardápio digital.
                </p>
              </div>
            </div>
            <div className="rounded-2xl border border-sky-200 bg-sky-50/80 p-4 text-sky-950">
              <strong>Acesso rápido:</strong> use o botão <strong>☰</strong> no canto superior esquerdo para acessar <em>Operação &amp; Financeiro</em>, <em>Cardápio &amp; Insumos</em>, <em>Delivery &amp; Relatórios</em> e <em>Configurações &amp; Equipe</em> sem nenhum menu repetido.
            </div>
          </div>
        ),
      });

      if (podeMesas) {
        lista.push({
          id: 'food_mesas_garcom',
          passoNumero: contador++,
          icone: <UtensilsCrossed size={16} />,
          titulo: '01 MESAS — Salão, Reservas e Garçom',
          tituloCurto: 'Mesas & Garçom',
          categoria: 'Operação Diária',
          destaque: 'Mapa compacto/detalhado, reservas e carrinho em lote',
          keywords: 'mesa reserva garcom comanda carrinho lote transferir cancelar pre conta pix',
          conteudo: (
            <div className="space-y-4 text-sm text-slate-700">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                  <div className="font-black text-slate-900">Mapa de Mesas &amp; Reservas</div>
                  <ul className="list-disc pl-5 m-0 space-y-1 leading-relaxed">
                    <li>Alterne entre <strong>Detalhado</strong> e <strong>Compacto</strong> e ajuste colunas (<code>Auto</code>, <code>3</code> ou <code>4</code>).</li>
                    <li>Filtre por status (<code>Livre</code>, <code>Ocupada</code>, <code>Fechar</code>, <code>Reservadas</code>) ou por <strong>Área / Localização</strong>.</li>
                    <li>Reserve mesas livres e, quando o cliente chegar, clique em <strong>Cliente Chegou — Abrir Comanda</strong> ou <strong>Liberar Mesa</strong>.</li>
                    <li>Os badges <code>🔥 FORNO</code> e <code>🔔 PRONTO!</code> mostram o status da cozinha em cada mesa.</li>
                  </ul>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                  <div className="font-black text-slate-900">Carrinho do Garçom &amp; Comanda</div>
                  <ul className="list-disc pl-5 m-0 space-y-1 leading-relaxed">
                    <li>Ao clicar em <strong>+</strong> nos produtos, os itens entram no carrinho de revisão com som de confirmação e controle <code>- qtd +</code>.</li>
                    <li>Abra <strong>Ver Pedido</strong> para adicionar chips rápidos (<em>Sem gelo</em>, <em>Sem cebola</em>, <em>Para viagem</em>) e <strong>Observação Geral da Cozinha</strong> antes de enviar o lote.</li>
                    <li>Use <strong>Transferir Mesa</strong> (com confirmação visual), <strong>Pedir Conta</strong> e <strong>Ver Conta</strong> (pré-conta com QR Code PIX na mesa).</li>
                    <li><strong>Cancelar Item</strong> exige motivo obrigatório, mantém o item riscado para conferência e grava na <em>Auditoria de Cancelamentos</em>.</li>
                  </ul>
                </div>
              </div>
            </div>
          ),
        });
      }

      if (podeKds) {
        lista.push({
          id: 'food_cozinha_kds',
          passoNumero: contador++,
          icone: <Sparkles size={16} />,
          titulo: '02 COZINHA — Painel KDS ao Vivo',
          tituloCurto: 'Cozinha (KDS)',
          categoria: 'Operação Diária',
          destaque: 'Fila unificada com timer, som e ticket sem preços',
          keywords: 'cozinha kds fila preparo pronto atraso som ticket impressao',
          conteudo: (
            <div className="space-y-3 text-sm text-slate-700">
              <p className="leading-relaxed m-0">
                O painel <strong>02 COZINHA (KDS)</strong> reúne automaticamente todos os pedidos ativos de <strong>Mesas</strong>, <strong>Retirada/Balcão</strong> e <strong>Delivery</strong>.
              </p>
              <ul className="list-disc pl-5 m-0 space-y-1.5 leading-relaxed">
                <li><strong>Filtros de fila:</strong> <code>Fila Ativa</code>, <code>Novos</code>, <code>Preparando</code> e <code>Prontos</code>.</li>
                <li><strong>Timer ao vivo:</strong> atualiza automaticamente a cada 15 segundos e destaca pedidos atrasados (<strong>15 min ou mais</strong>) com alerta visual.</li>
                <li><strong>Alerta sonoro:</strong> ative/desative o ícone de som no topo; ao chegar pedido novo, a cozinha toca um aviso sonoro automático.</li>
                <li><strong>Customizações visíveis:</strong> sabores, bordas, massas, adicionais e observações aparecem tanto nas comandas de mesa quanto nos cards de Delivery.</li>
                <li><strong>Ticket térmico da cozinha:</strong> imprime apenas quantidades, itens e observações (<strong>sem valores financeiros</strong>).</li>
              </ul>
            </div>
          ),
        });
      }

      if (podeCaixaFood) {
        lista.push({
          id: 'food_caixa_balcao',
          passoNumero: contador++,
          icone: <Wallet size={16} />,
          titulo: '03 CAIXA — Fechamento, Divisão, Taxa 10% e Balcão',
          tituloCurto: 'Caixa & Balcão',
          categoria: 'Operação Diária',
          destaque: 'Divisão por itens, taxa de serviço, desconto e resumo fixo',
          keywords: 'caixa fechamento divisao pessoas itens taxa 10 desconto motivo fiado balcao resumo fixo motoboy',
          conteudo: (
            <div className="space-y-4 text-sm text-slate-700">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-1.5">
                  <div className="font-black text-emerald-950">Fechamento de Comandas &amp; Mesas</div>
                  <ul className="list-disc pl-5 m-0 space-y-1 leading-relaxed">
                    <li>Abra o turno em <strong>Abrir Caixa</strong> e faça suprimento, sangria ou fechamento quando precisar.</li>
                    <li><strong>Divisão da Conta:</strong> escolha <code>Integral</code>, <code>Pessoas</code> (2x–5x) ou <code>Por Itens</code> (marcando os itens que cada pessoa vai pagar) e identifique o pagador.</li>
                    <li><strong>Taxa de Serviço (10%):</strong> ative/desative direto no resumo da comanda; o cupom e a pré-conta atualizam automaticamente.</li>
                    <li><strong>Desconto:</strong> informe valor ou <code>%</code>, preencha o motivo e remova com 1 clique se necessário.</li>
                    <li>Itens cancelados nunca são cobrados nem baixados do estoque ao fechar a mesa.</li>
                  </ul>
                </div>
                <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-1.5">
                  <div className="font-black text-amber-950">Pedido no Balcão &amp; Delivery</div>
                  <ul className="list-disc pl-5 m-0 space-y-1 leading-relaxed">
                    <li>Na aba <strong>Pedido no Balcão</strong>, a coluna <strong>Resumo do Pedido</strong> permanece fixa na direita enquanto você rola os produtos.</li>
                    <li>Lance pedidos para <strong>Retirada / Levar</strong> ou direto em uma <strong>Mesa</strong>.</li>
                    <li>Ao clicar em <strong>Confirmar</strong> em um novo pedido de Delivery, o sistema move para preparo e abre a impressão da comanda automaticamente.</li>
                    <li>Em <strong>Gestão de Pedidos &amp; Produção</strong>, gere o link exclusivo do motoboy com mapa da entrega.</li>
                  </ul>
                </div>
              </div>
            </div>
          ),
        });
      }

      if (podeCardapio) {
        lista.push({
          id: 'food_cardapio_pizzas',
          passoNumero: contador++,
          icone: <Tag size={16} />,
          titulo: '04 ADMIN — Cardápio, Pizzas (2 Sabores), Lanches e Açaí',
          tituloCurto: 'Cardápio & Pizzas',
          categoria: 'Gestão do Cardápio',
          destaque: 'Tamanhos com fatias, limite de sabores e adicionais grátis',
          keywords: 'cardapio pizza 2 sabores meio a meio broto pequena borda massa hamburguer acai adicionais gratis promocoes combos',
          badgeNovo: true,
          conteudo: (
            <div className="space-y-3 text-sm text-slate-700">
              <ul className="list-disc pl-5 m-0 space-y-1.5 leading-relaxed">
                <li><strong>Tamanhos &amp; Fatias:</strong> em <em>Opções &amp; Bordas</em>, configure multiplicador de preço, quantidade de <strong>fatias</strong> e o <strong>Máx. Sabores</strong> de cada tamanho.</li>
                <li><strong>Pizza pequena / Broto (1 sabor):</strong> tamanhos com <code>maxSabores: 1</code> não oferecem divisão em 2 sabores.</li>
                <li><strong>Pizza 2 sabores (meio a meio):</strong> tamanhos com <code>maxSabores: 2</code> permitem escolher tanto o <strong>1º sabor</strong> quanto o <strong>2º sabor</strong> dentro do montador, prevalecendo o maior valor.</li>
                <li><strong>Hambúrgueres &amp; Açaí:</strong> configure adicionais grátis inclusos (ex.: 3 acompanhamentos no açaí ou 0 no hambúrguer) e selecione os adicionais disponíveis.</li>
                <li><strong>Promoções &amp; Combos:</strong> acesse pelo Menu ☰ → <em>Cardápio, Salão &amp; Insumos → Promoções &amp; Combos</em> para criar banners com prazo, limite de combos e baixa automática nos itens.</li>
              </ul>
            </div>
          ),
        });
      }

      if (podeInsumos) {
        lista.push({
          id: 'food_insumos',
          passoNumero: contador++,
          icone: <Package size={16} />,
          titulo: 'Estoque de Insumos & Ingredientes',
          tituloCurto: 'Insumos',
          categoria: 'Gestão do Cardápio',
          destaque: 'Alertas críticos, reposição em lote e lista de compras',
          keywords: 'insumos ingredientes estoque critico reposicao lote custo compras',
          badgeNovo: true,
          conteudo: (
            <div className="space-y-3 text-sm text-slate-700">
              <p className="leading-relaxed m-0">
                Em <strong>04 ADMIN → Insumos</strong>, controle matérias-primas e embalagens da cozinha (queijos, carnes, farinhas, molhos, caixas).
              </p>
              <ul className="list-disc pl-5 m-0 space-y-1.5 leading-relaxed">
                <li><strong>Alerta crítico:</strong> ingredientes abaixo do mínimo aparecem destacados no topo com chip de reposição rápida <code>+10</code>.</li>
                <li><strong>Edição rápida:</strong> clique diretamente na quantidade para digitar um novo valor ou use <code>-5</code>, <code>-1</code>, <code>+1</code>, <code>+5</code> e <code>+10</code>.</li>
                <li><strong>Reposição em lote:</strong> reponha todos os itens críticos de uma vez (<code>+5</code>, <code>+10</code>, <code>+20</code>, <code>+50</code> ou valor livre).</li>
                <li><strong>Copiar Lista:</strong> gere a lista de compras formatada pronta para colar no WhatsApp do fornecedor.</li>
              </ul>
            </div>
          ),
        });
      }

      if (podeDeliveryFood) {
        lista.push({
          id: 'food_delivery_aparencia',
          passoNumero: contador++,
          icone: <QrCode size={16} />,
          titulo: 'Cardápio Digital, Logo, Capa e Horário 24h',
          tituloCurto: 'Aparência & Delivery',
          categoria: 'Delivery & Clientes',
          destaque: 'Link com o nome da loja, capa personalizada e acréscimo 24h',
          keywords: 'cardapio digital link copiar logo capa cor aparencia delivery taxas bairro horario 24h',
          badgeNovo: true,
          conteudo: (
            <div className="space-y-3 text-sm text-slate-700">
              <ul className="list-disc pl-5 m-0 space-y-1.5 leading-relaxed">
                <li><strong>Copiar Link do Cardápio:</strong> use o botão <strong>Copiar Link</strong> no topo direito (ao lado de <em>Delivery</em>) ou em <em>Aparência &amp; Links</em>. O link acompanha exatamente o nome atual da loja.</li>
                <li><strong>Aparência:</strong> envie a <strong>Logo Circular</strong>, a <strong>Imagem de Capa</strong> e escolha a <strong>Cor Principal</strong> com prévia ao vivo em <em>04 ADMIN → Aparência &amp; Links</em>.</li>
                <li><strong>Taxas &amp; Horários:</strong> configure horário de funcionamento, taxa fixa ou por bairro e tempo estimado em <em>Configurações de Delivery &amp; Taxas</em>.</li>
                <li><strong>Acréscimo 24h / Madrugada:</strong> configure percentual automático por horário (todos os itens ou por produto) em <em>Menu ☰ → Configurações → Definições &amp; Horário 24h</em>.</li>
              </ul>
            </div>
          ),
        });
      }

      if (podeBiEquipe) {
        lista.push({
          id: 'food_bi_equipe',
          passoNumero: contador++,
          icone: <BarChart3 size={16} />,
          titulo: 'Gráficos (BI), Auditoria e Equipe (Link Único)',
          tituloCurto: 'BI & Equipe',
          categoria: 'Administração',
          destaque: 'Horários de pico, cancelamentos e login único da equipe',
          keywords: 'graficos bi metricas rankings cancelamentos auditoria equipe funcionarios link oficial garcom cozinha caixa',
          conteudo: (
            <div className="space-y-3 text-sm text-slate-700">
              <ul className="list-disc pl-5 m-0 space-y-1.5 leading-relaxed">
                <li><strong>Gráficos (BI):</strong> analise curva de vendas, top produtos, faturamento por categoria, <strong>horários de pico da cozinha</strong> e formas de pagamento por período (Hoje, 7 Dias, 30 Dias, Ano).</li>
                <li><strong>Métricas &amp; Cancelamentos:</strong> acompanhe rankings por produto/atendente e a auditoria completa de itens cancelados (data, mesa, motivo, operador e valor).</li>
                <li><strong>Equipe &amp; Permissões:</strong> cadastre <em>Garçom</em>, <em>Cozinha (KDS)</em>, <em>Operador de Caixa</em>, <em>Supervisor</em> ou <em>Administrador</em> com permissões exclusivas de Lanches (acesso a Mesas, KDS, Caixa, Admin, Insumos, Promoções, Despesas/XML e BI).</li>
                <li><strong>Link Oficial da Equipe:</strong> toda a equipe (Admin, Garçom, Cozinha e Caixa) entra pelo <strong>mesmo link oficial</strong> usando CPF/Login e Senha — ao entrar, o sistema já abre na aba do cargo (Garçom → Mesas, Cozinha → KDS, Caixa → Caixa).</li>
              </ul>
            </div>
          ),
        });
      }

      return lista;
    }

    const temPermissaoVenda =
      isDono ||
      isAdminLoja ||
      (permissoesLoja?.caixa !== false && permissoesOperador?.vender !== false);
    const temPermissaoDelivery =
      isDono ||
      isAdminLoja ||
      (permissoesLoja?.delivery !== false && permissoesOperador?.gerenciar_delivery !== false);
    const temPermissaoEstoque =
      isDono ||
      isAdminLoja ||
      (permissoesLoja?.estoque !== false && permissoesOperador?.cadastrar_produtos !== false);
    const temPermissaoCaixaTurno =
      isDono ||
      isAdminLoja ||
      (permissoesLoja?.gestao_caixa !== false && permissoesOperador?.gestao_caixa !== false);
    const temPermissaoRelatorios =
      isDono ||
      isAdminLoja ||
      (permissoesLoja?.relatorios !== false && permissoesOperador?.ver_relatorios !== false);
    const temPermissaoAlertas =
      isDono ||
      isAdminLoja ||
      (permissoesLoja?.alertas !== false && permissoesOperador?.alertas_validade !== false);
    const temPermissaoEtiquetas =
      isDono ||
      isAdminLoja ||
      (permissoesLoja?.etiquetas !== false && permissoesOperador?.imprimir_etiquetas !== false);
    const temPermissaoFiado =
      isDono ||
      isAdminLoja ||
      (permissoesLoja?.devedores !== false && permissoesOperador?.gerenciar_devedores !== false);

    // 1. VISÃO GERAL & ROTINA DIÁRIA
    lista.push({
      id: 'guia_inicial_fluxo',
      passoNumero: contador++,
      icone: <Rocket size={16} />,
      titulo: 'Como Funciona o Sistema (Visão Geral e Rotina Diária)',
      tituloCurto: 'Visão Geral',
      categoria: '1. Comece Aqui',
      destaque: 'Rotina completa do início ao fim do dia',
      keywords: 'inicio comecar rotina menu lateral painel abas caixa comandas delivery visao geral',
      conteudo: (
        <div className="space-y-4">
          <div className="rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-50 to-indigo-50 p-4 sm:p-5 text-slate-800">
            <div className="flex items-center gap-2 font-black text-slate-900 text-base mb-1.5">
              <Sparkles size={18} className="text-sky-600 shrink-0" />
              <span>Bem-vindo ao Guia Atualizado da Loja</span>
            </div>
            <p className="text-sm leading-relaxed text-slate-700 m-0">
              O aplicativo integra <strong>Frente de Caixa (PDV)</strong>,{' '}
              <strong>Comandas de Consumo Local</strong>, <strong>Controle de Estoque por Lotes (FEFO)</strong>,{' '}
              <strong>Entrada de Nota Fiscal (XML/PDF)</strong>, <strong>Delivery Próprio</strong> e{' '}
              <strong>Central de Lucro Líquido Real</strong>. Siga os 5 passos da rotina diária:
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
            <h4 className="text-sm font-black text-slate-900 m-0">
              Os 5 passos da operação diária
            </h4>

            {[
              {
                num: 1,
                cor: 'border-l-blue-600 bg-slate-50',
                badge: 'bg-blue-600',
                titulo: 'Cadastre ou dê entrada no Estoque (Menu ☰ → Estoque & Produtos)',
                texto:
                  'Bipe o código de barras, dê entrada pela Nota Fiscal (XML ou PDF DANFE) ou crie itens de Balcão (+ Balcão). Produtos de API já salvam a foto no seu banco.',
              },
              {
                num: 2,
                cor: 'border-l-emerald-600 bg-slate-50',
                badge: 'bg-emerald-600',
                titulo: 'Abra o Turno do Caixa (Menu ☰ → Caixa & Vendas → Gestão de Caixa)',
                texto:
                  'Informe o fundo de troco inicial da gaveta para liberar o PDV e registrar todas as vendas do dia separadas por forma de pagamento.',
              },
              {
                num: 3,
                cor: 'border-l-sky-600 bg-slate-50',
                badge: 'bg-sky-600',
                titulo: 'Atenda no Balcão pelo Painel Lateral com 3 Abas',
                texto:
                  'À direita da grade ficam as abas Caixa / Venda, Comandas e Delivery. Adicione produtos, aplique desconto (R$ ou %), divida a conta por pessoas quando precisar e finalize.',
              },
              {
                num: 4,
                cor: 'border-l-amber-500 bg-amber-50/70',
                badge: 'bg-amber-600',
                titulo: 'Receba Pedidos no Delivery Próprio',
                texto:
                  'Compartilhe o Link do Cardápio com seus clientes. Quando entrar pedido, o sistema toca alerta, dá baixa FEFO no aceite, gera rota no Maps para o motoboy e confirma com PIN de 6 dígitos.',
              },
              {
                num: 5,
                cor: 'border-l-indigo-600 bg-indigo-50/60',
                badge: 'bg-indigo-600',
                titulo: 'Feche o Turno e confira o Lucro Real (Menu ☰ → Relatórios)',
                texto:
                  'Conte o caixa no encerramento do expediente e acompanhe na Central de Relatórios o faturamento bruto, o custo (CMV), os descontos aplicados e o lucro líquido real.',
              },
            ].map((passo) => (
              <div
                key={passo.num}
                className={`flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 border-l-4 ${passo.cor}`}
              >
                <span
                  className={`${passo.badge} text-white w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-black shrink-0 mt-0.5`}
                >
                  {passo.num}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-slate-900">{passo.titulo}</div>
                  <p className="text-xs sm:text-[13px] text-slate-600 mt-1 mb-0 leading-relaxed">
                    {passo.texto}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
            <h4 className="text-sm font-black text-slate-900 m-0">
              Mapa rápido do Menu Lateral (Botão ☰ fixo no topo esquerdo)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-950">
                <strong>1. Caixa & Vendas:</strong> Gestão de Caixa, Carrinho, Painel Lateral, Comandas/Mesas, Fiado e Histórico.
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950">
                <strong>2. Estoque & Produtos:</strong> Com Código, + Balcão, Entrada de Nota XML/PDF, Posição/Validades, Notificações, Câmera e Etiquetas.
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950">
                <strong>3. Delivery:</strong> Painel de Pedidos, Ver Cardápio do Cliente e Copiar Link do Cardápio.
              </div>
              <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-950">
                <strong>4. Relatórios:</strong> Central de Relatórios & Lucro Real (4 Abas) e Gráficos de Faturamento.
              </div>
              <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 sm:col-span-2 lg:col-span-2">
                <strong>5. Configurações & Equipe:</strong> Caixas & Permissões, NFC-e Fiscal, Chave PIX,{' '}
                <strong>Definições (Estoque Zerado, Acréscimo 24h e Botões do PDV)</strong>, Alertas WhatsApp e Tutorial.
              </div>
            </div>
          </div>
        </div>
      ),
    });

    // 2. FRENTE DE CAIXA (PDV), DESCONTO, DIVISÃO & PIX
    if (temPermissaoVenda) {
      lista.push({
        id: 'pdv_vendas',
        passoNumero: contador++,
        icone: <ShoppingCart size={16} />,
        titulo: 'Frente de Caixa (PDV), Desconto, Dividir Conta & PIX',
        tituloCurto: 'PDV & Vendas',
        categoria: '2. Caixa, Balcão & Comandas',
        destaque: 'Bipagem, balança, desconto >5%, dividir e PIX',
        keywords:
          'pdv venda carrinho bipagem leitor camera balanca 2xxxx desconto percentual valor negativo 5% dividir pessoas pix cupom nfce atalhos',
        conteudo: (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-2.5">
              <h4 className="text-sm font-black text-slate-900 m-0 flex items-center gap-2">
                <ScanBarcode size={16} className="text-emerald-600" />
                <span>3 jeitos rápidos de lançar produtos</span>
              </h4>
              <ul className="pl-5 m-0 space-y-2 text-xs sm:text-[13px] text-slate-700 leading-relaxed list-disc">
                <li>
                  <strong>Leitor USB / Bluetooth:</strong> bipe direto na tela sem clicar em campo algum. Bipar o mesmo produto soma quantidade; produtos de lote múltiplo baixam primeiro o lote que vence antes (<strong>FEFO</strong>).
                </li>
                <li>
                  <strong>Etiquetas de balança (padrão 2xxxx):</strong> o sistema lê peso e preço exatos na hora.
                </li>
                <li>
                  <strong>Câmera, busca ou clique no card:</strong> use a câmera no topo (ou no menu lateral), pesquise sem precisar de acento ou clique em <strong>+ Carrinho</strong>.
                </li>
                <li>
                  <strong>📝 Avulso (Item Sem Cadastro):</strong> na barra superior do Caixa (ao lado de <code>🟢 Aberto</code>, <code>Desconto</code> e <code>🗑️</code>), clique em <strong>📝 Avulso</strong> para vender um produto que não está cadastrado informando apenas <strong>Descrição</strong>, <strong>Valor (R$)</strong> e <strong>Quantidade</strong>.
                </li>
              </ul>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2">
                <div className="text-sm font-black text-emerald-950">Desconto controlado (R$ ou %)</div>
                <ul className="pl-4 m-0 space-y-1.5 text-xs text-emerald-950/90 leading-relaxed list-disc">
                  <li>
                    Clique no botão <strong>Desconto</strong> no painel/carrinho para ativar o campo de desconto em <strong>R$</strong> ou <strong>%</strong>.
                  </li>
                  <li>
                    Funciona em <strong>todas as formas de pagamento</strong> (PIX, Dinheiro, Crédito, Débito e Fiado).
                  </li>
                  <li>
                    <strong>Travas de proteção:</strong> não aceita valor maior que o total da compra, porcentagem acima de <code>100%</code> nem desconto que deixe a venda negativa.
                  </li>
                  <li>
                    <strong>Confirmação acima de 5%:</strong> sempre que o desconto passar de <code>5%</code>, o sistema pede confirmação na tela antes de finalizar.
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 space-y-2">
                <div className="text-sm font-black text-blue-950">Dividir Conta & Pagamentos</div>
                <ul className="pl-4 m-0 space-y-1.5 text-xs text-blue-950/90 leading-relaxed list-disc">
                  <li>
                    No canto direito de <strong>Forma de Pagamento</strong>, clique em <strong>👥 Dividir</strong> (2 a 50 pessoas) para mostrar na hora o valor exato por pessoa.
                  </li>
                  <li>
                    <strong>Regra do Fiado:</strong> quando a forma selecionada for <strong>Fiado</strong>, o botão Dividir é ocultado automaticamente; use a busca por nome ou telefone do cliente. Ao finalizar a venda no Fiado, o sistema volta sozinho para <strong>PIX</strong> para evitar lançar a próxima compra na conta errada.
                  </li>
                  <li>
                    <strong>PIX e Troco automático:</strong> gere QR Code usando a Chave PIX da loja ou informe o valor recebido em dinheiro para ver o troco exato.
                  </li>
                  <li>
                    <strong>Comprovante / NFC-e:</strong> logo abaixo da prévia do cupom há o botão para enviar o recibo/nota direto para o cliente no WhatsApp.
                  </li>
                </ul>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-xs text-slate-700 flex flex-wrap gap-x-4 gap-y-1">
              <strong className="text-slate-900">Atalhos no PC:</strong>
              <span><code>F2</code> Buscar</span>
              <span><code>F4</code> Abrir/Fechar Caixa</span>
              <span><code>F8</code> Carrinho ampliado</span>
              <span><code>F9</code> Balcão rápido</span>
              <span><code>ESC</code> Fechar janelas</span>
            </div>
          </div>
        ),
      });

      // 3. COMANDAS / MESAS
      lista.push({
        id: 'comandas_mesas',
        passoNumero: contador++,
        icone: <UtensilsCrossed size={16} />,
        titulo: 'Comandas e Mesas (Consumo Local)',
        tituloCurto: 'Comandas / Mesas',
        categoria: '2. Caixa, Balcão & Comandas',
        destaque: 'Abrir mesas, lançar itens, pagamento parcial e dividir',
        keywords: 'comanda mesa consumo local bar balcao parcial dividir conta fechar comanda',
        badgeNovo: true,
        conteudo: (
          <div className="space-y-4">
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 sm:p-5 text-indigo-950">
              <div className="font-black text-sm mb-1 flex items-center gap-2">
                <UtensilsCrossed size={16} className="text-indigo-700" />
                <span>Controle prático de mesas e consumo no local</span>
              </div>
              <p className="text-xs sm:text-[13px] leading-relaxed m-0">
                Use a aba <strong>Comandas</strong> no Painel Lateral direito ou acesse pelo{' '}
                <strong>Menu ☰ → Caixa & Vendas → Comandas / Mesas</strong>.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-2.5">
              <ul className="pl-5 m-0 space-y-2 text-xs sm:text-[13px] text-slate-700 leading-relaxed list-disc">
                <li>
                  <strong>Abrir comanda:</strong> informe número da comanda/mesa, nome do cliente ou referência.
                </li>
                <li>
                  <strong>Enviar do carrinho para comanda:</strong> lance bebidas no PDV normal e clique em <strong>Comanda</strong> no topo do carrinho para jogar os itens direto na mesa aberta.
                </li>
                <li>
                  <strong>Pagamentos parciais & divisão:</strong> receba parte do valor durante o atendimento ou use os botões de divisão por pessoas (<code>👥 Dividir</code>) para calcular o quanto cabe a cada pessoa.
                </li>
                <li>
                  <strong>Fechamento integrado:</strong> ao encerrar a comanda, o estoque é baixado pela ordem FEFO, a venda entra no turno do caixa e o comprovante pode ser impresso.
                </li>
              </ul>
            </div>
          </div>
        ),
      });
    }

    // 4. DELIVERY PRÓPRIO & CARDÁPIO DO CLIENTE
    if (temPermissaoDelivery) {
      lista.push({
        id: 'modulo_delivery_completo',
        passoNumero: contador++,
        icone: <Bike size={16} />,
        titulo: 'Delivery Próprio, Cardápio Online, Motoboy e PIN',
        tituloCurto: 'Delivery & Cardápio',
        categoria: '3. Delivery & Cardápio',
        destaque: 'Link da loja, categorias, ocultar itens, abrir/fechar e PIN',
        keywords:
          'delivery cardapio cliente link loja motoboy maps pin categorias ocultos abrir fechar regioes taxas estoque zerado',
        conteudo: (
          <div className="space-y-4">
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5 text-amber-950">
              <div className="font-black text-sm mb-1">
                Cardápio digital próprio sincronizado em tempo real com o estoque
              </div>
              <p className="text-xs sm:text-[13px] leading-relaxed m-0">
                Copie o link exclusivo da loja em <strong>Menu ☰ → Delivery → Copiar Link do Cardápio</strong>. Quando o cliente abre (<code>/?loja=...</code>), vê apenas o cardápio público da loja.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
                <h4 className="text-sm font-black text-slate-900 m-0">
                  Melhorias no Cardápio do Cliente
                </h4>
                <ul className="pl-4 m-0 space-y-1.5 text-xs text-slate-700 leading-relaxed list-disc">
                  <li>
                    <strong>Categorias unificadas:</strong> variações como <em>bebidas</em>, <em>Bebidas</em> e <em>BEBIDAS</em> ficam juntas em um só botão no cardápio.
                  </li>
                  <li>
                    <strong>Estoque zerado oculto para o cliente:</strong> mesmo se a loja ativar venda com estoque zerado no PDV, itens com <code>0 un</code> ou vencidos somem do cardápio (exceto balcão com estoque ilimitado).
                  </li>
                  <li>
                    <strong>Ocultar itens escolhidos:</strong> nas configurações do Delivery, use o seletor de tela cheia (idêntico à grade do PDV) para esconder do cardápio itens que só vende no balcão.
                  </li>
                  <li>
                    <strong>Abrir / Fechar instantâneo e Regiões:</strong> botão rápido para abrir ou fechar o delivery na hora e lista de bairros/taxas sincronizada em tempo real.
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
                <h4 className="text-sm font-black text-slate-900 m-0">
                  Atendimento do pedido e entrega
                </h4>
                <ol className="pl-4 m-0 space-y-1.5 text-xs text-slate-700 leading-relaxed list-decimal">
                  <li>
                    <strong>Alerta sonoro:</strong> novos pedidos tocam campainha na aba Delivery até você aceitar.
                  </li>
                  <li>
                    <strong>Aceitar Pedido:</strong> desconta automaticamente do lote FEFO e lança no turno do caixa.
                  </li>
                  <li>
                    <strong>Imprimir Comanda:</strong> envie para impressora térmica 58mm ou 80mm.
                  </li>
                  <li>
                    <strong>Link Motoboy:</strong> envia pedido, troco e link da rota no Google Maps pelo WhatsApp do entregador.
                  </li>
                  <li>
                    <strong>PIN de 6 dígitos:</strong> confirme a entrega com o código exibido no celular do cliente.
                  </li>
                </ol>
              </div>
            </div>
          </div>
        ),
      });
    }

    // 5. ESTOQUE, BALCÃO & FOTOS NO BANCO
    if (temPermissaoEstoque) {
      lista.push({
        id: 'estoque_cadastro_lotes',
        passoNumero: contador++,
        icone: <Package size={16} />,
        titulo: 'Cadastro de Produtos, Balcão, Lotes e Fotos no Banco',
        tituloCurto: 'Estoque & Fotos',
        categoria: '4. Estoque, Notas & Definições',
        destaque: 'Com Código vs + Balcão, validade opcional e catálogo',
        keywords:
          'cadastro produto com codigo balcao estoque ilimitado controlado validade opcional lote fefo foto banco catalogo global',
        conteudo: (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-1.5">
                <div className="text-sm font-black text-emerald-950">
                  Com Código (EAN / Produto Industrial)
                </div>
                <p className="text-xs text-emerald-950/90 leading-relaxed m-0">
                  Bipe o código de barras para buscar primeiro no <strong>estoque da loja</strong>, depois no{' '}
                  <strong>Catálogo Global</strong> e só se não existir, nas <strong>APIs externas</strong>. A{' '}
                  <strong>data de validade é opcional</strong> (se não preencher, nada de data inventada é salvo). Lotes diferentes do mesmo código ficam unidos em 1 card e baixam em ordem FEFO.
                </p>
              </div>

              <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 space-y-1.5">
                <div className="text-sm font-black text-sky-950">
                  + Balcão (Escolha estoque por produto)
                </div>
                <p className="text-xs text-sky-950/90 leading-relaxed m-0">
                  Ideal para porções, combos, gelo ou lanches. Em cada produto de balcão você escolhe individualmente entre{' '}
                  <strong>Estoque Infinito/Contínuo</strong> (nunca esgota) ou <strong>Controlar Quantidade em Estoque</strong> (baixa unidade por unidade até zerar).
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-2">
              <h4 className="text-sm font-black text-slate-900 m-0">
                Fotos puxadas da API salvas direto no seu banco
              </h4>
              <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed m-0">
                Sempre que um produto novo traz a foto pela API (no cadastro ou na Nota Fiscal), o servidor baixa a imagem validada, comprime (~300px) e grava diretamente no <strong>estoque da loja</strong> e no <strong>Catálogo Global</strong>. Quando você cadastrar o mesmo produto em outra loja, ele já puxa do seu banco sem gastar cota de API nem depender de links externos no tablet.
              </p>
            </div>
          </div>
        ),
      });

      // 6. ENTRADA DE NOTA FISCAL (XML / PDF DANFE)
      lista.push({
        id: 'entrada_nota_fiscal',
        passoNumero: contador++,
        icone: <FileCheck2 size={16} />,
        titulo: 'Entrada de Nota Fiscal (XML e PDF DANFE)',
        tituloCurto: 'Nota Fiscal XML/PDF',
        categoria: '4. Estoque, Notas & Definições',
        destaque: 'Puxa preço já em estoque e busca novos nas APIs',
        keywords:
          'nota fiscal xml pdf danfe entrada estoque preco venda custo margem enriquecimento catalogo api foto',
        badgeNovo: true,
        conteudo: (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-2.5">
              <h4 className="text-sm font-black text-slate-900 m-0">
                Importação inteligente em 3 etapas
              </h4>
              <ol className="pl-5 m-0 space-y-2 text-xs sm:text-[13px] text-slate-700 leading-relaxed list-decimal">
                <li>
                  <strong>Leia o arquivo XML ou PDF da DANFE:</strong> em{' '}
                  <strong>Menu ☰ → Estoque & Produtos → Entrada de Nota</strong>, o sistema extrai fornecedor, chave, quantidades, NCM e custo unitário.
                </li>
                <li>
                  <strong>Itens que já existem no estoque:</strong> quando o produto já está cadastrado na loja, a nota <strong>puxa automaticamente o seu Preço de Venda atual</strong> e calcula a margem sem você precisar digitar do zero.
                </li>
                <li>
                  <strong>Produtos novos buscados automaticamente:</strong> itens que ainda não estão no estoque nem no Catálogo Global são consultados automaticamente nas APIs para preencher nome limpo, marca, categoria e salvar a foto comprimida no banco.
                </li>
              </ol>
            </div>
          </div>
        ),
      });
    }

    // 7. DEFINIÇÕES DA LOJA (ESTOQUE ZERADO E BOTÕES DO PDV)
    if (isDono || isAdminLoja) {
      lista.push({
        id: 'definicoes_loja_pdv',
        passoNumero: contador++,
        icone: <Settings size={16} />,
        titulo: 'Definições da Loja: Estoque Zerado, Acréscimo 24h & Botões do PDV',
        tituloCurto: 'Definições do PDV',
        categoria: '4. Estoque, Notas & Definições',
        destaque: 'Regras da loja, preço automático 24h/madrugada e botões do PDV',
        keywords:
          'definicoes configuracao loja venda estoque zerado ocultar botao tela pdv menu 3 tracos fixo barra lateral acrescimo horario 24h madrugada porcentagem delivery',
        badgeNovo: true,
        conteudo: (
          <div className="space-y-4">
            <div className="rounded-2xl border border-orange-200 bg-orange-50/70 p-4 sm:p-5 text-orange-950">
              <div className="font-black text-sm mb-1 flex items-center gap-2">
                <Settings size={16} className="text-orange-600" />
                <span>Onde fica: Menu ☰ → Configurações & Equipe → Definições</span>
              </div>
              <p className="text-xs sm:text-[13px] leading-relaxed m-0">
                A tela de <strong>Definições</strong> abre em tela cheia para configurar de uma só vez as regras operacionais, o acréscimo automático por horário (24h/madrugada) e os atalhos visíveis para toda a equipe da loja.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-1.5">
                <div className="text-sm font-black text-slate-900">1. Venda com Estoque Zerado</div>
                <p className="text-xs text-slate-700 leading-relaxed m-0">
                  Ative quando precisar permitir vendas ou baixas manuais no PDV mesmo com saldo <code>0 un</code>. Por segurança, no <strong>Cardápio do Delivery</strong> os itens zerados continuam sumindo automaticamente para o cliente.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-1.5">
                <div className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                  <Lock size={14} className="text-sky-700" />
                  <span>2. Ocultar Botões da Tela do PDV</span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed m-0">
                  Limpe o visual do PDV ocultando botões que você não usa no topo (<code>Com Código</code>, <code>+ Balcão</code>, <code>Sino</code>, <code>Carrinho</code>, <code>Delivery</code>, <code>Painel Lateral</code>, <code>Câmera</code>, <code>Filtros</code> ou <code>Trocar/Sair</code>). Tudo continua funcionando no <strong>Menu ☰</strong>, que é fixo e nunca pode ser ocultado.
                </p>
              </div>

              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-1.5 md:col-span-2">
                <div className="text-sm font-black text-indigo-950">
                  3. 🌙 Acréscimo por Horário (Atendimento 24h / Madrugada)
                </div>
                <p className="text-xs text-slate-700 leading-relaxed m-0">
                  Aumenta automaticamente o preço de venda no PDV, Comandas e (opcionalmente) no <strong>Cardápio Digital (Delivery)</strong> durante o horário configurado (ex: <code>22:00</code> às <code>06:00</code>), sem alterar o preço base cadastrado no estoque.
                </p>
                <ul className="text-xs text-slate-700 list-disc pl-4 space-y-1 m-0 pt-1">
                  <li>
                    Ative a chave do acréscimo e defina a <strong>Hora de Início</strong> e a <strong>Hora de Fim</strong>.
                  </li>
                  <li>
                    Clique em <strong>🖥️ Abrir Produtos (Tela PDV)</strong> para escolher entre aplicar uma porcentagem única em <strong>Todos os Produtos</strong> ou configurar <strong>Por Item (% individual)</strong>.
                  </li>
                  <li>
                    Na grade visual do PDV, você vê a foto, o preço atual e o novo preço na hora, podendo digitar qualquer <code>%</code> em cada produto ou aplicar uma porcentagem personalizada em lote nos itens visíveis (<code>Nos visíveis → Aplicar</code>).
                  </li>
                </ul>
              </div>
            </div>
          </div>
        ),
      });
    }

    // 8. GESTÃO DE CAIXA, TURNOS & NFC-E FISCAL
    if (temPermissaoCaixaTurno) {
      lista.push({
        id: 'gestao_caixa_turnos',
        passoNumero: contador++,
        icone: <Wallet size={16} />,
        titulo: 'Gestão de Caixa, Turnos, Chave PIX & NFC-e Fiscal',
        tituloCurto: 'Caixa & NFC-e',
        categoria: '5. Financeiro, Relatórios & Fiado',
        destaque: 'Abertura, sangria, suprimento, fechamento e nota fiscal',
        keywords: 'caixa turno abertura sangria suprimento fechamento gaveta pix qrcode nfce focus nuvem fiscal',
        conteudo: (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-[13px] text-slate-700">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <strong className="text-slate-900 block mb-1">Abertura, Sangria & Suprimento</strong>
                Abra informando o troco inicial. Registre <strong>Sangria</strong> ao retirar dinheiro da gaveta e <strong>Suprimento</strong> quando reforçar moedas/cédulas.
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <strong className="text-slate-900 block mb-1">Fechamento & Conferência</strong>
                Ao fechar o turno, confira os totais esperados por dinheiro, PIX, crédito, débito e fiado com histórico salvo na nuvem.
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <strong className="text-slate-900 block mb-1 flex items-center gap-1.5">
                  <QrCode size={14} className="text-emerald-600" /> Chave PIX da Loja
                </strong>
                Configure em <strong>Configurações & Equipe → Chave PIX da Loja</strong> para gerar QR Code pronto na tela de venda e no comprovante.
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <strong className="text-slate-900 block mb-1">Emissão Fiscal (NFC-e)</strong>
                Configure em <strong>Configuração Fiscal</strong> (Focus NFe ou Nuvem Fiscal) para emitir NFC-e na venda e enviar o DANFE/XML ao cliente com 1 toque.
              </div>
            </div>
          </div>
        ),
      });
    }

    // 9. RELATÓRIOS, LUCRO REAL, VALIDADES & ETIQUETAS
    if (temPermissaoRelatorios || temPermissaoAlertas || temPermissaoEtiquetas) {
      lista.push({
        id: 'central_relatorios_lucro',
        passoNumero: contador++,
        icone: <BarChart3 size={16} />,
        titulo: 'Relatórios de Lucro Real, Alertas de Validade & Etiquetas',
        tituloCurto: 'Relatórios & Etiquetas',
        categoria: '5. Financeiro, Relatórios & Fiado',
        destaque: 'CMV, lucro líquido após descontos, WhatsApp e gôndola',
        keywords:
          'relatorios lucro real cmv historico estorno graficos validades alertas sino whatsapp etiquetas prateleira a4 termica',
        conteudo: (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-2.5 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
              <div>
                <strong className="text-slate-900">1. Central de Relatórios & Lucro Real (4 Abas):</strong> compara{' '}
                <em>Faturamento Bruto</em>, <em>Custo dos Produtos (CMV)</em> e{' '}
                <strong>Lucro Líquido Real</strong> (já descontando os descontos dados nas vendas), além de Histórico com 2ª via/Estorno, Posição de Estoque e Inteligência Delivery.
              </div>
              <div>
                <strong className="text-slate-900">2. Gráficos de Faturamento:</strong> horários de pico, curva de vendas, desempenho por categoria e produtos campeões.
              </div>
              <div className="flex items-start gap-2">
                <BellRing size={15} className="text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900">Notificações & Alertas WhatsApp:</strong> acompanha produtos vencidos, próximos ao vencimento (7/15/30 dias) e estoque baixo com disparo direto para o WhatsApp da gerência.
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Tag size={15} className="text-slate-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900">Etiquetas de Prateleira:</strong> gera etiquetas com código de barras e preço para impressora térmica ou folha A4.
                </div>
              </div>
            </div>
          </div>
        ),
      });
    }

    // 10. CADERNETA DE FIADO
    if (temPermissaoFiado) {
      lista.push({
        id: 'caderneta_fiado',
        passoNumero: contador++,
        icone: <CreditCard size={16} />,
        titulo: 'Caderneta de Devedores (Fiado), Edição de Compras & Cobrança',
        tituloCurto: 'Fiado / Devedores',
        categoria: '5. Financeiro, Relatórios & Fiado',
        destaque: 'Cards compactos, editar/trocar itens, retorno ao PIX e extrato',
        keywords: 'fiado caderneta devedor limite credito pagamento parcial recebimento cobranca whatsapp editar excluir compra card pix',
        conteudo: (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <ul className="pl-5 m-0 space-y-2 text-xs sm:text-[13px] text-slate-700 leading-relaxed list-disc">
              <li>
                <strong>Cadastro e limite:</strong> cadastre em <strong>Menu ☰ → Caixa & Vendas → Devedores / Fiado</strong> com nome, telefone, CPF e limite autorizado.
              </li>
              <li>
                <strong>Pesquisa rápida e retorno automático ao PIX:</strong> ao marcar Fiado no PDV, busque por nome ou telefone. Após concluir a venda no Fiado, a forma de pagamento retorna automaticamente para <strong>PIX</strong> para evitar lançamentos acidentais no cliente seguinte.
              </li>
              <li>
                <strong>Cards compactos com Edição e Exclusão:</strong> cada compra aparece em card compacto com os itens e botões <strong>✏️ Editar</strong> (alterar descrição, quantidade, valor, <strong>🔄 Trocar</strong> produto pelo item correto do estoque, incluir ou remover itens) e <strong>🗑️ Excluir</strong>, recalculando o saldo devedor na hora.
              </li>
              <li>
                <strong>Amortização parcial e extrato WhatsApp:</strong> registre pagamentos parciais ou quitação total e envie o extrato dos itens direto para o WhatsApp do cliente.
              </li>
            </ul>
          </div>
        ),
      });
    }

    // 11. EQUIPE, OFFLINE, PWA & SEGURANÇA
    lista.push({
      id: 'equipe_seguranca_offline',
      passoNumero: contador++,
      icone: <ShieldCheck size={16} />,
      titulo: 'Equipe, Modo Offline, App Instalado (PWA) e Blindagem',
      tituloCurto: 'Offline & Segurança',
      categoria: '6. Equipe & Segurança',
      destaque: 'Permissões por caixa, blindagem de imagens e proteção',
      keywords:
        'equipe operador permissao offline sincronizacao pwa sessao unica blindagem imagem pixel bomb seguranca master dona app',
      conteudo: (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs sm:text-[13px] text-slate-700">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-1.5">
              <div className="font-black text-slate-900 flex items-center gap-1.5">
                <Users size={15} className="text-blue-600" />
                <span>Caixas & Permissões</span>
              </div>
              <p className="leading-relaxed m-0">
                Em <strong>Configurações & Equipe → Caixas & Permissões</strong>, crie operadores individuais escolhendo se cada caixa pode ver lucro, dar desconto, estornar ou alterar estoque.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-1.5">
              <div className="font-black text-slate-900 flex items-center gap-1.5">
                <WifiOff size={15} className="text-amber-600" />
                <span>Offline + Sessão Contínua (PWA)</span>
              </div>
              <p className="leading-relaxed m-0">
                Se a internet cair, suas vendas continuam e entram na fila prioritária para sincronizar automaticamente na nuvem. Ao abrir o aplicativo instalado no celular/tablet, a sessão permanece conectada.
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-1.5 md:col-span-2">
              <div className="font-black text-emerald-950 flex items-center gap-1.5">
                <ShieldCheck size={15} className="text-emerald-700" />
                <span>Blindagem Automática contra Imagens Maliciosas e Arquivos Pesados</span>
              </div>
              <p className="leading-relaxed m-0 text-emerald-950/90">
                Tanto nas fotos puxadas de APIs quanto nos envios manuais e OCR, o sistema inspeciona os <em>magic bytes</em> reais e lê as dimensões do cabeçalho antes de abrir o arquivo — bloqueando scripts/SVG disfarçados, streams gigantes e bombas de descompressão (<em>pixel bombs</em>). Todas as fotos salvas são re-encodificadas em miniatura segura no navegador.
              </p>
            </div>

            {isDono && (
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-1.5 md:col-span-2">
                <div className="font-black text-indigo-950 flex items-center gap-1.5">
                  <Crown size={15} className="text-indigo-700" />
                  <span>Área Exclusiva da Dona do App (Master)</span>
                </div>
                <p className="leading-relaxed m-0 text-indigo-950/90">
                  Gerenciamento de múltiplas lojas, bloqueio/desbloqueio remoto, alteração de senha master, conversão segura de códigos para Balcão/Sem Código de Barras e atualização global de produtos no Catálogo Master.
                </p>
              </div>
            )}
          </div>
        </div>
      ),
    });

    return lista;
  }, [ehFood, cargoOperador, isDono, isAdminLoja, permissoesLoja, permissoesOperador]);

  const topicosFiltrados = useMemo(() => {
    if (!termoBusca.trim()) return topicos;
    return topicos.filter((t) =>
      correspondeBusca(termoBusca, t.titulo, t.tituloCurto, t.categoria, t.destaque || '', t.keywords)
    );
  }, [topicos, termoBusca]);

  const topicoAtivo = useMemo(() => {
    const achou = topicosFiltrados.find((t) => t.id === topicoSelecionadoId);
    if (achou) return achou;
    const achouGlobal = !termoBusca.trim()
      ? topicos.find((t) => t.id === topicoSelecionadoId)
      : undefined;
    if (achouGlobal) return achouGlobal;
    return topicosFiltrados.length > 0 ? topicosFiltrados[0] : null;
  }, [topicos, topicosFiltrados, topicoSelecionadoId, termoBusca]);

  const indiceAtivo = useMemo(() => {
    if (!topicoAtivo) return 0;
    const idx = topicosFiltrados.findIndex((t) => t.id === topicoAtivo.id);
    return idx >= 0 ? idx : 0;
  }, [topicosFiltrados, topicoAtivo]);

  const categorias = useMemo(() => {
    const map = new Map<string, TopicoManual[]>();
    topicosFiltrados.forEach((t) => {
      if (!map.has(t.categoria)) {
        map.set(t.categoria, []);
      }
      map.get(t.categoria)!.push(t);
    });
    return Array.from(map.entries());
  }, [topicosFiltrados]);

  useEffect(() => {
    if (conteudoScrollRef.current) {
      conteudoScrollRef.current.scrollTop = 0;
    }
  }, [topicoAtivo?.id]);

  useVoltarHierarquico(visivel, onFechar);

  if (!visivel) return null;

  const progressoPct = topicosFiltrados.length > 0 ? Math.round(((indiceAtivo + 1) / topicosFiltrados.length) * 100) : 100;
  const ehUltimoPasso = indiceAtivo >= topicosFiltrados.length - 1;

  return (
    <div className="fixed inset-0 z-[999999] bg-slate-50 flex flex-col">
      {/* CABEÇALHO LIMPO EM TELA CHEIA */}
      <div className="shrink-0 bg-slate-900 text-white border-b border-slate-800 px-4 md:px-6 py-3">
        <div className="max-w-[1440px] mx-auto w-full flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <BookOpen size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-white m-0 leading-tight truncate">
                Tutorial Passo a Passo & Manual do Sistema
              </h2>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-500/20 text-sky-200 border border-sky-400/30">
                  {isDono
                    ? 'Dona do App (Master)'
                    : isAdminLoja
                    ? 'Gerência da Loja'
                    : cargoOperador || (ehFood ? 'Equipe Lanches' : 'Operador de Caixa')}
                </span>
                {nomeOperador && <span className="text-[11px] text-slate-300">{nomeOperador}</span>}
                {nomeLoja && <span className="text-[11px] text-slate-400">Loja: {nomeLoja}</span>}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-1 md:flex-initial justify-end min-w-[240px]">
            <div className="relative flex-1 md:w-72 max-w-sm">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="search"
                autoComplete="off"
                placeholder={
                  ehFood
                    ? 'Buscar assunto (ex: mesa, pizza, KDS, taxa 10%, insumos)...'
                    : 'Buscar assunto (ex: desconto, nota, fiado)...'
                }
                value={termoBusca}
                onChange={(e) => setTermoBusca(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-sky-400"
              />
            </div>

            <button
              type="button"
              onClick={onFechar}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold cursor-pointer shrink-0"
            >
              <CheckCircle2 size={14} />
              <span>Concluir</span>
            </button>

            <button
              type="button"
              onClick={onFechar}
              title="Fechar Tutorial"
              aria-label="Fechar Tutorial"
              className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* ATALHOS HORIZONTAIS SOMENTE NO CELULAR (SEM DUPLICAR NO DESKTOP) */}
      <div className="flex md:hidden items-center gap-1.5 overflow-x-auto px-3 py-2 bg-white border-b border-slate-200 shrink-0">
        {topicosFiltrados.map((topico) => {
          const ativo = topicoAtivo?.id === topico.id;
          return (
            <button
              key={`mob_${topico.id}`}
              type="button"
              onClick={() => setTopicoSelecionadoId(topico.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border ${
                ativo
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              <span>{topico.passoNumero}.</span>
              <span>{topico.tituloCurto}</span>
              {topico.badgeNovo && (
                <span
                  className={`text-[9px] font-black px-1.5 py-0.2 rounded-full ${
                    ativo ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  Novo
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* CORPO PRINCIPAL EM 2 COLUNAS */}
      <div className="flex-1 flex min-h-0 overflow-hidden max-w-[1440px] w-full mx-auto bg-white md:border-x md:border-slate-200">
        {/* ÍNDICE LATERAL LIMPO NO DESKTOP/TABLET */}
        <aside className="hidden md:flex w-80 shrink-0 border-r border-slate-200 bg-slate-50/70 flex-col min-h-0">
          <div className="px-4 py-3 border-b border-slate-200 bg-white shrink-0">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 mb-1.5">
              <span>Progresso do guia</span>
              <span className="text-sky-700 font-extrabold">
                {indiceAtivo + 1} / {topicos.length} passos
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-sky-600 transition-all duration-200 rounded-full"
                style={{ width: `${progressoPct}%` }}
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-4">
            {topicosFiltrados.length === 0 ? (
              <div className="p-5 text-center text-xs text-slate-500">
                Nenhum tópico encontrado para <strong>"{termoBusca}"</strong>.
              </div>
            ) : (
              categorias.map(([catNome, itens]) => (
                <div key={catNome} className="space-y-1.5">
                  <div className="px-2 text-[10px] font-black uppercase tracking-wider text-slate-500">
                    {catNome}
                  </div>
                  <div className="space-y-1">
                    {itens.map((topico) => {
                      const ativo = topicoAtivo?.id === topico.id;
                      return (
                        <button
                          key={topico.id}
                          type="button"
                          onClick={() => setTopicoSelecionadoId(topico.id)}
                          className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                            ativo
                              ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                              : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                              ativo ? 'bg-white/15 text-white' : 'bg-slate-100 text-sky-700'
                            }`}
                          >
                            {topico.icone}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span
                                className={`text-[10px] font-black uppercase ${
                                  ativo ? 'text-sky-100' : 'text-slate-400'
                                }`}
                              >
                                Passo {topico.passoNumero}
                              </span>
                              {topico.badgeNovo && (
                                <span
                                  className={`text-[9px] font-black px-1.5 py-0.5 rounded-full ${
                                    ativo ? 'bg-emerald-400 text-slate-950' : 'bg-emerald-100 text-emerald-800'
                                  }`}
                                >
                                  Novo
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-extrabold leading-snug line-clamp-2 mt-0.5">
                              {topico.tituloCurto}
                            </div>
                            {topico.destaque && (
                              <div
                                className={`text-[11px] leading-tight line-clamp-1 mt-0.5 ${
                                  ativo ? 'text-sky-100' : 'text-slate-500'
                                }`}
                              >
                                {topico.destaque}
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>

        {/* PAINEL DE LEITURA */}
        <div ref={conteudoScrollRef} className="flex-1 overflow-y-auto bg-slate-50/50 p-4 sm:p-6 md:p-8">
          {topicoAtivo ? (
            <div className="max-w-4xl mx-auto flex flex-col gap-5 pb-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-sky-50 text-sky-700 border border-sky-200 flex items-center justify-center shrink-0">
                  {topicoAtivo.icone}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-black uppercase tracking-wider text-sky-700">
                      {topicoAtivo.categoria} • Passo {topicoAtivo.passoNumero} de {topicos.length}
                    </span>
                    {topicoAtivo.badgeNovo && (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        Atualizado
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg sm:text-xl font-black text-slate-900 mt-1 mb-0 leading-snug">
                    {topicoAtivo.titulo}
                  </h3>
                </div>
              </div>

              <div>{topicoAtivo.conteudo}</div>

              {/* NAVEGAÇÃO INFERIOR PASSO A PASSO */}
              <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-200 flex-wrap">
                <button
                  type="button"
                  disabled={indiceAtivo <= 0}
                  onClick={() => {
                    if (indiceAtivo > 0) setTopicoSelecionadoId(topicosFiltrados[indiceAtivo - 1].id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold border ${
                    indiceAtivo <= 0
                      ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50 cursor-pointer'
                  }`}
                >
                  <ChevronLeft size={15} />
                  <span>Passo Anterior</span>
                </button>

                <span className="text-xs font-bold text-slate-500">
                  Passo {indiceAtivo + 1} de {topicosFiltrados.length}
                </span>

                {ehUltimoPasso ? (
                  <button
                    type="button"
                    onClick={onFechar}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer shadow-xs"
                  >
                    <CheckCircle2 size={15} />
                    <span>Concluir Leitura</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTopicoSelecionadoId(topicosFiltrados[indiceAtivo + 1].id)}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black cursor-pointer shadow-xs"
                  >
                    <span>Próximo Passo</span>
                    <ChevronRight size={15} />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="max-w-md mx-auto text-center py-16 text-slate-500 text-sm">
              Nenhum assunto encontrado para <strong>"{termoBusca}"</strong>. Limpe a busca para ver todos os passos.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
