# Regras Permanentes de Desenvolvimento (AGENTS.md)

Este arquivo é injetado automaticamente nas instruções de todo agente de IA que atua neste repositório.

## 📌 Regra Obrigatória de Leitura Prévia e Escopo Estrito
Antes de executar qualquer nova alteração, refatoração ou implementação solicitada pelo usuário:
1. Você **DEVE OBRIGATORIAMENTE LER** os arquivos em `/docs/referencia-app/` (`01-regras-de-ouro.md`, `02-mapa-de-funcoes.md`, `03-antes-e-agora.md`) e `/DOCUMENTACAO-PROJETO.md`.
2. **REGRA INEGOCIÁVEL DE ESCOPO:** Altere **SOMENTE** o que o usuário pediu explicitamente. **NÃO** modifique telas, botões, layouts, fluxos ou funções que não façam parte direta do pedido.
3. Essa leitura garante que você sempre parta do **estado real do projeto**, respeitando a arquitetura estabelecida, os limites de armazenamento (IndexedDB vs LocalStorage 5MB), as regras de segurança do Firestore e os componentes existentes.

## 📝 Regra Obrigatória de Atualização Contínua
Após concluir as alterações solicitadas pelo usuário:
1. Você **DEVE OBRIGATORIAMENTE ATUALIZAR** `/docs/referencia-app/03-antes-e-agora.md` (registrando **como era antes** e **como está agora**) e `/DOCUMENTACAO-PROJETO.md`.
2. Registre na seção **Histórico de Alterações (Changelog)** o resumo das modificações realizadas (data, escopo e arquivos afetados).
3. Caso tenham sido adicionados novos componentes, arquivos em `/src/lib/` ou regras de negócio, atualize a seção correspondente na documentação antes de finalizar a resposta.
