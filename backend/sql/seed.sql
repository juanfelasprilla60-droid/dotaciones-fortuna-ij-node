-- ============================================================
-- Datos iniciales de Dotaciones Fortuna IJ
-- Usuario gerente: gerente@dotacionesfortunaij.com / Admin123*
-- (Cambia la contraseña después del primer inicio de sesión)
-- ============================================================

USE dotaciones_fortuna_ij;

-- Gerente general (hash bcrypt de Admin123*)
INSERT INTO users (name, last_name, email, password_hash, role, document_type, document_number, phone, status)
VALUES ('Gerente', 'General', 'gerente@dotacionesfortunaij.com',
        '$2a$10$qmTAKlVlZMSsb6minc7TR.8TFrfxDMIseddP39EbFqcFQuZGgjVq6',
        'GERENTE_GENERAL', 'CC', '1000000000', '3000000000', 1)
ON DUPLICATE KEY UPDATE email = email;

-- Empleado de ejemplo
INSERT INTO users (name, last_name, email, password_hash, role, document_type, document_number, phone, status)
VALUES ('Empleado', 'Demo', 'empleado@dotacionesfortunaij.com',
        '$2a$10$qmTAKlVlZMSsb6minc7TR.8TFrfxDMIseddP39EbFqcFQuZGgjVq6',
        'EMPLEADO', 'CC', '1000000001', '3000000001', 1)
ON DUPLICATE KEY UPDATE email = email;

-- Cliente de ejemplo
INSERT INTO users (name, last_name, email, password_hash, role, document_type, document_number, phone, status)
VALUES ('Cliente', 'Demo', 'cliente@dotacionesfortunaij.com',
        '$2a$10$qmTAKlVlZMSsb6minc7TR.8TFrfxDMIseddP39EbFqcFQuZGgjVq6',
        'CLIENTE', 'CC', '1000000002', '3000000002', 1)
ON DUPLICATE KEY UPDATE email = email;

-- Proveedores
INSERT INTO suppliers (name, nit, contact_name, phone, email, address, supplied_materials, notes)
VALUES
('Textiles Andinos S.A.S.', '900123456-1', 'Laura Gómez', '3101112233', 'ventas@textilesandinos.com',
 'Calle 15 # 20-30, Bogotá', JSON_ARRAY('TELAS', 'HILOS'), 'Proveedor principal de telas'),
('Insumos del Norte', '900654321-2', 'Carlos Ruiz', '3202223344', 'contacto@insumosnorte.com',
 'Carrera 8 # 12-45, Medellín', JSON_ARRAY('INSUMOS', 'BOTONES', 'CIERRES'), 'Buen tiempo de entrega')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Productos terminados
INSERT INTO products (code, name, description, category, material, color, size, unit, kind, stock, min_stock, unit_cost, sale_price, image, location)
VALUES
('CAM-001', 'Camisa industrial manga larga', 'Camisa de trabajo en drill, resistente y cómoda.', 'CAMISAS', 'Drill', 'Azul', 'M', 'UNIDAD', 'TERMINADO', 40, 10, 35000, 65000, '/assets/img/uniforme-industrial.png', 'Bodega Principal'),
('JEAN-001', 'Jean industrial', 'Jean reforzado para trabajo pesado.', 'JEANS', 'Denim', 'Negro', '32', 'UNIDAD', 'TERMINADO', 25, 8, 48000, 89000, '/assets/img/pantalon-jean-industrial.png', 'Bodega Principal'),
('BOT-001', 'Botas de seguridad', 'Botas con punta de acero y suela antideslizante.', 'BOTAS', 'Cuero', 'Café', '42', 'PAR', 'TERMINADO', 15, 5, 85000, 150000, '/assets/img/botas-punta-acero-azul.png', 'Bodega Principal'),
('CHA-001', 'Chaleco reflectivo', 'Chaleco de alta visibilidad.', 'CHAQUETAS', 'Poliéster', 'Naranja', 'L', 'UNIDAD', 'TERMINADO', 30, 10, 18000, 38000, '/assets/img/chaleco-naranja.png', 'Bodega Principal')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Materias primas
INSERT INTO products (code, name, description, category, material, color, size, unit, kind, stock, min_stock, unit_cost, sale_price, location)
VALUES
('TEL-001', 'Tela drill azul', 'Rollo de tela drill para confección.', 'TELAS', 'Drill', 'Azul', 'N/A', 'METRO', 'MATERIAL', 500, 100, 12000, 0, 'Bodega de materiales'),
('HIL-001', 'Hilo resistente', 'Cono de hilo de poliéster.', 'HILOS', 'Poliéster', 'Negro', 'N/A', 'ROLLO', 'MATERIAL', 80, 20, 8000, 0, 'Bodega de materiales')
ON DUPLICATE KEY UPDATE name = VALUES(name);
