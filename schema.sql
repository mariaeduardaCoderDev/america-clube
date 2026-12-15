-- Rode uma vez no seu banco MySQL (TiDB Cloud, PlanetScale-like, etc.)
CREATE TABLE IF NOT EXISTS usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario VARCHAR(50) NOT NULL UNIQUE,
  nome VARCHAR(100) NOT NULL,
  papel ENUM('adm','tecnico') NOT NULL,
  senha_hash VARCHAR(100) NOT NULL
);
-- Cada seção do site (partidas, elenco, noticias, gestao, historia) fica numa linha
CREATE TABLE IF NOT EXISTS secoes (
  chave VARCHAR(30) PRIMARY KEY,
  conteudo LONGTEXT NOT NULL,
  atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  atualizado_por VARCHAR(50) NULL
);
