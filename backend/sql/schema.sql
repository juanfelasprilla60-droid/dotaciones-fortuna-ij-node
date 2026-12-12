-- ============================================================
-- Dotaciones Fortuna IJ — Esquema MySQL 8.0
-- Ejecutar este archivo en MySQL Workbench (o con mysql CLI).
-- ============================================================

CREATE DATABASE IF NOT EXISTS dotaciones_fortuna_ij
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE dotaciones_fortuna_ij;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS audit_events;
DROP TABLE IF EXISTS order_status_history;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS cart_items;
DROP TABLE IF EXISTS inventory_movements;
DROP TABLE IF EXISTS pqrs;
DROP TABLE IF EXISTS password_resets;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS suppliers;
DROP TABLE IF EXISTS users;

SET FOREIGN_KEY_CHECKS = 1;

-- ------------------------------------------------------------
-- Usuarios y autenticación
-- ------------------------------------------------------------
CREATE TABLE users (
    id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name            VARCHAR(80)  NOT NULL,
    last_name       VARCHAR(80)  NOT NULL DEFAULT '',
    email           VARCHAR(150) NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,
    role            ENUM('GERENTE_GENERAL','ADMIN_INVENTARIO','EMPLEADO','CLIENTE')
                    NOT NULL DEFAULT 'CLIENTE',
    document_type   VARCHAR(10)  NULL,
    document_number VARCHAR(30)  NULL,
    phone           VARCHAR(20)  NULL,
    status          TINYINT(1)   NOT NULL DEFAULT 1,
    created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_users_email (email),
    UNIQUE KEY uq_users_document (document_type, document_number),
    INDEX idx_users_role (role),
    INDEX idx_users_status (status)
) ENGINE=InnoDB;

CREATE TABLE password_resets (
    id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT UNSIGNED NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at DATETIME NOT NULL,
    used       TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_reset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_reset_token (token_hash)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Proveedores
-- ------------------------------------------------------------
CREATE TABLE suppliers (
    id                 BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name               VARCHAR(100) NOT NULL,
    nit                VARCHAR(25)  NULL,
    contact_name       VARCHAR(80)  NULL,
    phone              VARCHAR(20)  NOT NULL,
    email              VARCHAR(150) NULL,
    address            VARCHAR(150) NOT NULL,
    supplied_materials JSON NULL,
    notes              VARCHAR(300) NULL,
    status             TINYINT(1) NOT NULL DEFAULT 1,
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_suppliers_nit (nit),
    INDEX idx_suppliers_status (status)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Productos (terminados y materias primas)
-- ------------------------------------------------------------
CREATE TABLE products (
    id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code        VARCHAR(30)  NOT NULL,
    name        VARCHAR(100) NOT NULL,
    description VARCHAR(400) NULL,
    category    VARCHAR(40)  NOT NULL DEFAULT 'OTROS',
    material    VARCHAR(80)  NULL,
    color       VARCHAR(50)  NULL,
    size        VARCHAR(20)  NOT NULL DEFAULT 'N/A',
    unit        VARCHAR(20)  NOT NULL DEFAULT 'UNIDAD',
    kind        ENUM('TERMINADO','MATERIAL') NOT NULL DEFAULT 'TERMINADO',
    stock       DECIMAL(12,2) NOT NULL DEFAULT 0,
    min_stock   DECIMAL(12,2) NOT NULL DEFAULT 5,
    unit_cost   DECIMAL(12,2) NOT NULL DEFAULT 0,
    sale_price  DECIMAL(12,2) NOT NULL DEFAULT 0,
    image       VARCHAR(255) NULL,
    location    VARCHAR(80)  NULL,
    supplier_id BIGINT UNSIGNED NULL,
    status      TINYINT(1) NOT NULL DEFAULT 1,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_products_code (code),
    CONSTRAINT fk_product_supplier FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL,
    INDEX idx_products_kind (kind),
    INDEX idx_products_status (status)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Movimientos de inventario (Kardex)
-- ------------------------------------------------------------
CREATE TABLE inventory_movements (
    id                 BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    product_id         BIGINT UNSIGNED NOT NULL,
    type               ENUM('ENTRADA','SALIDA','AJUSTE') NOT NULL,
    quantity           DECIMAL(12,2) NOT NULL,
    stock_after        DECIMAL(12,2) NOT NULL,
    unit_cost          DECIMAL(12,2) NOT NULL DEFAULT 0,
    reason             VARCHAR(250) NOT NULL,
    reference_document VARCHAR(80)  NULL,
    supplier_id        BIGINT UNSIGNED NULL,
    user_id            BIGINT UNSIGNED NOT NULL,
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_move_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    CONSTRAINT fk_move_supplier FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL,
    CONSTRAINT fk_move_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
    INDEX idx_moves_product (product_id),
    INDEX idx_moves_created (created_at)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Carrito
-- ------------------------------------------------------------
CREATE TABLE cart_items (
    id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id       BIGINT UNSIGNED NOT NULL,
    product_id    BIGINT UNSIGNED NOT NULL,
    quantity      DECIMAL(12,2) NOT NULL,
    variant       JSON NULL,
    customization JSON NULL,
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_cart_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_cart_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    UNIQUE KEY uq_cart_user_product (user_id, product_id)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Pedidos
-- ------------------------------------------------------------
CREATE TABLE orders (
    id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code             VARCHAR(30) NOT NULL,
    user_id          BIGINT UNSIGNED NOT NULL,
    status           ENUM('PENDIENTE','CONFIRMADO','EN_PREPARACION','ENVIADO','ENTREGADO','CANCELADO')
                     NOT NULL DEFAULT 'PENDIENTE',
    total            DECIMAL(12,2) NOT NULL DEFAULT 0,
    shipping_address JSON NOT NULL,
    notes            VARCHAR(300) NULL,
    carrier          VARCHAR(60)  NULL,
    tracking_number  VARCHAR(80)  NULL,
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_orders_code (code),
    CONSTRAINT fk_order_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
    INDEX idx_orders_user (user_id),
    INDEX idx_orders_status (status)
) ENGINE=InnoDB;

CREATE TABLE order_items (
    id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id   BIGINT UNSIGNED NOT NULL,
    product_id BIGINT UNSIGNED NULL,
    name       VARCHAR(100) NOT NULL,
    quantity   DECIMAL(12,2) NOT NULL,
    unit_price DECIMAL(12,2) NOT NULL,
    subtotal   DECIMAL(12,2) NOT NULL,
    variant    JSON NULL,
    CONSTRAINT fk_item_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    CONSTRAINT fk_item_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
    INDEX idx_items_order (order_id)
) ENGINE=InnoDB;

CREATE TABLE order_status_history (
    id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id   BIGINT UNSIGNED NOT NULL,
    status     VARCHAR(20) NOT NULL,
    note       VARCHAR(250) NULL,
    user_id    BIGINT UNSIGNED NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_hist_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    CONSTRAINT fk_hist_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_hist_order (order_id)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- PQRS
-- ------------------------------------------------------------
CREATE TABLE pqrs (
    id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id       BIGINT UNSIGNED NULL,
    anonymous     TINYINT(1) NOT NULL DEFAULT 0,
    type          ENUM('peticion','queja','reclamo','sugerencia') NOT NULL DEFAULT 'peticion',
    subject       VARCHAR(150) NULL,
    description   TEXT NOT NULL,
    attachment    VARCHAR(500) NULL,
    status        ENUM('abierto','en_revision','resuelto','cerrado') NOT NULL DEFAULT 'abierto',
    contact_email VARCHAR(150) NULL,
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_pqrs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_pqrs_status (status)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- Auditoría
-- ------------------------------------------------------------
CREATE TABLE audit_events (
    id        BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id   BIGINT UNSIGNED NULL,
    action    VARCHAR(60) NOT NULL,
    entity    VARCHAR(40) NULL,
    entity_id VARCHAR(40) NULL,
    detail    JSON NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_audit_created (created_at)
) ENGINE=InnoDB;
