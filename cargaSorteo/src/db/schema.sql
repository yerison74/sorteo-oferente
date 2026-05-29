-- Base de datos de prueba (referencia)

CREATE TABLE oferente (
  id CHAR(9) PRIMARY KEY,
  name VARCHAR(180) NOT NULL,
  rpe VARCHAR(6) NOT NULL,
  lote_a BOOLEAN NOT NULL DEFAULT FALSE,
  lote_b BOOLEAN NOT NULL DEFAULT FALSE,
  code VARCHAR(20) NOT NULL UNIQUE
);

CREATE TABLE lote (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lote INTEGER NOT NULL,
  lote_type CHAR(1) NOT NULL CHECK (lote_type IN ('A', 'B')),
  item INTEGER NOT NULL,
  item_name VARCHAR(180) NOT NULL,
  province VARCHAR(120) NOT NULL,
  item_price DECIMAL(14, 2) NOT NULL,
  total_price DECIMAL(14, 2) NOT NULL
);

CREATE TABLE result (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lote INTEGER NOT NULL,
  lote_type CHAR(1) NOT NULL CHECK (lote_type IN ('A', 'B')),
  encargado CHAR(9) NOT NULL,
  auxiliar_1 CHAR(9),
  auxiliar_2 CHAR(9),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (encargado) REFERENCES oferente(id),
  FOREIGN KEY (auxiliar_1) REFERENCES oferente(id),
  FOREIGN KEY (auxiliar_2) REFERENCES oferente(id)
);
