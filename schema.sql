-- Rode uma vez no seu banco MySQL (TiDB Cloud, PlanetScale-like, etc.)
-- (O site também cria/atualiza as tabelas novas sozinho, então rodar de novo é seguro.)
CREATE TABLE IF NOT EXISTS usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario VARCHAR(50) NOT NULL UNIQUE,
  nome VARCHAR(100) NOT NULL,
  papel ENUM('adm','tecnico') NOT NULL,
  senha_hash VARCHAR(100) NOT NULL,
  dono TINYINT(1) NOT NULL DEFAULT 0   -- 1 = dono do site (só existe um; não pode ser removido)
);
-- Cada seção do site (partidas, elenco, comissao, parceiros, noticias, gestao, historia) fica numa linha
CREATE TABLE IF NOT EXISTS secoes (
  chave VARCHAR(30) PRIMARY KEY,
  conteudo LONGTEXT NOT NULL,
  atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  atualizado_por VARCHAR(50) NULL
);
-- Versões anteriores de cada seção (para desfazer alterações pelo painel)
CREATE TABLE IF NOT EXISTS secoes_historico (
  id INT AUTO_INCREMENT PRIMARY KEY,
  chave VARCHAR(30) NOT NULL,
  conteudo LONGTEXT NOT NULL,
  salvo_em TIMESTAMP NULL,
  por VARCHAR(50) NULL,
  criado_em TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_chave (chave, id)
);
-- Registro de tudo o que foi feito no painel (nenhuma rota da API apaga isto)
CREATE TABLE IF NOT EXISTS auditoria (
  id INT AUTO_INCREMENT PRIMARY KEY,
  em TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  usuario VARCHAR(50) NOT NULL,
  papel VARCHAR(10) NULL,
  acao VARCHAR(30) NOT NULL,
  secao VARCHAR(30) NULL,
  resumo VARCHAR(400) NULL,
  versao_id INT NULL,
  INDEX idx_secao (secao, id)
);
-- Limite de tentativas de login (bloqueio temporário após muitos erros)
CREATE TABLE IF NOT EXISTS login_tentativas (
  chave VARCHAR(120) PRIMARY KEY,
  falhas INT NOT NULL DEFAULT 0,
  janela_ini BIGINT NOT NULL DEFAULT 0,
  bloqueado_ate BIGINT NOT NULL DEFAULT 0
);
SELECT usuario, nome, papel, dono FROM usuarios;
