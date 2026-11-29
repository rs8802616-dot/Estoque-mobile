# Regras de Ouro e Escopo Estrito

1. **Alterar SOMENTE o que foi pedido:**
   - Antes de editar qualquer arquivo, leia `docs/referencia-app/02-mapa-de-funcoes.md` e `docs/referencia-app/03-antes-e-agora.md` (além de `DOCUMENTACAO-PROJETO.md`).
   - **Nunca** altere telas, botões, layouts, fluxos, textos ou regras que não façam parte direta do pedido atual do usuário.
   - Se uma mudança puder afetar outra tela ou fluxo (ex.: `CardapioClienteDeliveryModal`, `MotoboyDeliveryView`, `CupomVendaModal`), verifique antes e mantenha o comportamento existente intacto.

2. **Preservação de dados e cache:**
   - Nunca apague dados de produção/lojas no Firestore sem solicitação explícita.
   - Sempre valide `npm run lint`, `npx tsx --test tests/*.test.ts` e `npm run build` após alterações de código antes de publicar no GitHub.
