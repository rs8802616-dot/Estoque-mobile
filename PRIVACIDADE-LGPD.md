# Política de Privacidade, Termos de Uso, Minimização e Retenção de Dados (LGPD)

## 1. Dados Coletados e Finalidade
- **Clientes Delivery:** Nome, telefone/WhatsApp e endereço de entrega são utilizados exclusivamente para separação, entrega e rastreio do pedido na loja escolhida.
- **Clientes Fiado (Crediário):** Nome, telefone e histórico de compras/pagamentos são isolados por loja (`lojaId`) para controle de crédito do estabelecimento.
- **Operadores & Auditoria:** Identificador da loja, nome do operador e registros de auditoria operacional para rastreabilidade fiscal e de caixa.

## 2. Isolamento entre Clientes e Lojas
- **Isolamento por loja (`lojaId`) e comprovante (`pedidoId + PIN`):** o cardápio público do cliente não assina nem carrega pedidos de terceiros, nem alterna contexto entre lojas diferentes. A consulta e o cancelamento no servidor (`/api/cliente-delivery`) exigem correspondência exata de `lojaId`, `pedidoId` e do PIN exclusivo do pedido.
- **Links de entregador (motoboy):** usam rota com escopo da loja (`/p/<loja>/<numeroPedido>`), token aleatório com validade máxima de **12 horas** e desativação automática **5 minutos** após a entrega.

## 3. Regra de Cancelamento (Padrão Zé Delivery)
- **Antes do aceite pela loja (`pendente`):** o cliente pode cancelar o pedido diretamente pelo app informando o motivo.
- **Após o aceite pela loja (`em_separacao`, `pronto`, `saiu_para_entrega`):** como o preparo/entrega já foi iniciado, o cancelamento deve ser solicitado diretamente pelo WhatsApp do estabelecimento.

## 4. Prazo de Retenção
- **Logs de auditoria local e tentativas de login:** mantidos por até **180 dias (6 meses)**, sendo podados automaticamente após esse período.
- **Cache de imagens offline (IndexedDB):** máximo de **500 itens** e expiração automática após **7 dias**.

## 5. Direitos do Titular (Exclusão e Anonimização — Art. 18 da LGPD)
- No próprio cardápio do cliente (**Privacidade, Termos & Excluir Dados**), o cliente pode apagar imediatamente seus dados salvos no dispositivo e anonimizar nome, telefone, endereço e observações de pedidos concluídos/cancelados diretamente no banco Firestore (`/api/cliente-delivery` -> `excluir_meus_dados`).
- Ao realizar **logout**, os tokens de sessão e identificadores do operador são removidos do `localStorage` e `sessionStorage` do dispositivo.
