x-- Vườn Xanh — lược đồ MySQL 8 (utf8mb4). SINH TỰ ĐỘNG từ BE/app/models bằng `python -m scripts.dump_schema`.
-- Migration thật chạy bằng Alembic (BE/alembic). File này để DA tra cứu, vẽ ERD, viết truy vấn.
SET NAMES utf8mb4;

CREATE TABLE ai_logs (
	question VARCHAR(500) NOT NULL COMMENT 'đã lọc SĐT/email', 
	answer_source ENUM('AI','RULE_FALLBACK','BLOCKED') NOT NULL, 
	latency_ms INTEGER NOT NULL, 
	ip_hash VARCHAR(64) NOT NULL, 
	meta JSON, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_ai_logs PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE categories (
	slug VARCHAR(80) NOT NULL, 
	name VARCHAR(120) NOT NULL, 
	parent_id BIGINT, 
	note VARCHAR(255), 
	track_expiry BOOL NOT NULL, 
	min_days_left SMALLINT NOT NULL, 
	tax_category ENUM('NONG_SAN_TUOI','NONG_SAN_SO_CHE','CHE_BIEN','KHAC') NOT NULL, 
	sort_order INTEGER NOT NULL, 
	status ENUM('ACTIVE','HIDDEN') NOT NULL, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_categories PRIMARY KEY (id), 
	CONSTRAINT uq_categories_slug UNIQUE (slug), 
	CONSTRAINT fk_categories_parent_id_categories FOREIGN KEY(parent_id) REFERENCES categories (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE delivery_slots (
	code VARCHAR(10) NOT NULL COMMENT '08-10', 
	label VARCHAR(20) NOT NULL, 
	start_hour SMALLINT NOT NULL, 
	end_hour SMALLINT NOT NULL, 
	capacity INTEGER NOT NULL, 
	is_active BOOL NOT NULL, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_delivery_slots PRIMARY KEY (id), 
	CONSTRAINT uq_delivery_slots_code UNIQUE (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE faqs (
	question VARCHAR(255) NOT NULL, 
	answer_md TEXT NOT NULL, 
	sort_order INTEGER NOT NULL, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_faqs PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE idempotency_keys (
	id BIGINT NOT NULL AUTO_INCREMENT, 
	`key` VARCHAR(80) NOT NULL, 
	endpoint VARCHAR(120) NOT NULL, 
	request_hash VARCHAR(64) NOT NULL, 
	response_status SMALLINT NOT NULL, 
	response_body JSON NOT NULL, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_idempotency_keys PRIMARY KEY (id), 
	CONSTRAINT uq_idempotency_keys_key UNIQUE (`key`, endpoint)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE payment_webhook_events (
	nonce VARCHAR(80) NOT NULL, 
	payment_ref VARCHAR(40) NOT NULL, 
	signature_ok BOOL NOT NULL, 
	http_status SMALLINT NOT NULL, 
	result VARCHAR(255) NOT NULL, 
	payload JSON NOT NULL, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_payment_webhook_events PRIMARY KEY (id), 
	CONSTRAINT uq_payment_webhook_events_nonce UNIQUE (nonce)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_payment_webhook_events_payment_ref ON payment_webhook_events (payment_ref);

CREATE TABLE provinces (
	code VARCHAR(10) NOT NULL, 
	name VARCHAR(80) NOT NULL, 
	CONSTRAINT pk_provinces PRIMARY KEY (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE receipt_counters (
	day DATE NOT NULL, 
	last_no INTEGER NOT NULL, 
	CONSTRAINT pk_receipt_counters PRIMARY KEY (day)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE recipes (
	slug VARCHAR(120) NOT NULL, 
	name VARCHAR(160) NOT NULL, 
	description TEXT, 
	dish_type VARCHAR(30) NOT NULL, 
	is_vegetarian BOOL NOT NULL, 
	region VARCHAR(20), 
	cook_minutes SMALLINT NOT NULL, 
	difficulty VARCHAR(20) NOT NULL, 
	default_servings SMALLINT NOT NULL, 
	tags JSON, 
	steps JSON NOT NULL, 
	image_url VARCHAR(500), 
	tone VARCHAR(9), 
	status ENUM('DRAFT','PUBLISHED','HIDDEN') NOT NULL, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_recipes PRIMARY KEY (id), 
	CONSTRAINT uq_recipes_slug UNIQUE (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE settings (
	`key` VARCHAR(60) NOT NULL, 
	value JSON, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_settings PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE suppliers (
	code VARCHAR(20) NOT NULL, 
	name VARCHAR(160) NOT NULL, 
	address VARCHAR(255), 
	phone VARCHAR(15), 
	is_importer BOOL NOT NULL, 
	lead_time_days SMALLINT NOT NULL, 
	status ENUM('ACTIVE','INACTIVE') NOT NULL, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_suppliers PRIMARY KEY (id), 
	CONSTRAINT uq_suppliers_code UNIQUE (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE tax_profiles (
	code VARCHAR(40) NOT NULL, 
	name VARCHAR(160) NOT NULL, 
	rates JSON NOT NULL COMMENT '{tax_category: phần trăm}', 
	is_active BOOL NOT NULL, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_tax_profiles PRIMARY KEY (id), 
	CONSTRAINT uq_tax_profiles_code UNIQUE (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE users (
	supabase_uid VARCHAR(64), 
	email VARCHAR(190) NOT NULL, 
	full_name VARCHAR(120) NOT NULL, 
	phone VARCHAR(15), 
	`role` ENUM('admin','sales','warehouse','customer') NOT NULL, 
	status ENUM('active','locked','deleted') NOT NULL, 
	analytics_consent BOOL NOT NULL, 
	last_login_at DATETIME, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_users PRIMARY KEY (id), 
	CONSTRAINT uq_users_supabase_uid UNIQUE (supabase_uid), 
	CONSTRAINT uq_users_email UNIQUE (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_users_phone ON users (phone);
CREATE INDEX ix_users_role ON users (`role`);

CREATE TABLE accounting_periods (
	code VARCHAR(10) NOT NULL COMMENT 'YYYY-MM', 
	start_date DATE NOT NULL, 
	end_date DATE NOT NULL, 
	status ENUM('OPEN','CLOSED') NOT NULL, 
	closed_by BIGINT, 
	closed_at DATETIME, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_accounting_periods PRIMARY KEY (id), 
	CONSTRAINT uq_accounting_periods_code UNIQUE (code), 
	CONSTRAINT fk_accounting_periods_closed_by_users FOREIGN KEY(closed_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE addresses (
	user_id BIGINT NOT NULL, 
	receiver_name VARCHAR(120) NOT NULL, 
	phone VARCHAR(15) NOT NULL, 
	province_code VARCHAR(10) NOT NULL, 
	ward_code VARCHAR(40) NOT NULL, 
	street VARCHAR(255) NOT NULL, 
	is_default BOOL NOT NULL, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_addresses PRIMARY KEY (id), 
	CONSTRAINT fk_addresses_user_id_users FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_addresses_user_id ON addresses (user_id);

CREATE TABLE analytics_events (
	name VARCHAR(40) NOT NULL COMMENT 'view_item, add_to_cart, begin_checkout, purchase, recipe_add', 
	session_id VARCHAR(40) NOT NULL, 
	user_id BIGINT, 
	props JSON, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_analytics_events PRIMARY KEY (id), 
	CONSTRAINT fk_analytics_events_user_id_users FOREIGN KEY(user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_analytics_events_name ON analytics_events (name);

CREATE TABLE audit_logs (
	actor_id BIGINT, 
	actor_email VARCHAR(190), 
	action VARCHAR(60) NOT NULL COMMENT 'order.status, phone.reveal, export.csv, …', 
	entity VARCHAR(40) NOT NULL, 
	entity_id VARCHAR(40) NOT NULL, 
	`before` JSON, 
	after JSON, 
	ip VARCHAR(45), 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_audit_logs PRIMARY KEY (id), 
	CONSTRAINT fk_audit_logs_actor_id_users FOREIGN KEY(actor_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_audit_logs_action ON audit_logs (action);
CREATE INDEX ix_audit_logs_actor_id ON audit_logs (actor_id);

CREATE TABLE blocked_phones (
	phone_hash VARCHAR(64) NOT NULL COMMENT 'HMAC(pepper, sđt) — không lưu số gốc', 
	phone_masked VARCHAR(20) NOT NULL, 
	reason VARCHAR(255) NOT NULL, 
	created_by BIGINT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_blocked_phones PRIMARY KEY (phone_hash), 
	CONSTRAINT fk_blocked_phones_created_by_users FOREIGN KEY(created_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE cod_settlements (
	code VARCHAR(20) NOT NULL, 
	carrier VARCHAR(120) NOT NULL, 
	period_label VARCHAR(40) NOT NULL, 
	status ENUM('OPEN','CLOSED') NOT NULL, 
	expected_total BIGINT NOT NULL, 
	actual_total BIGINT, 
	closed_by BIGINT, 
	closed_at DATETIME, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_cod_settlements PRIMARY KEY (id), 
	CONSTRAINT uq_cod_settlements_code UNIQUE (code), 
	CONSTRAINT fk_cod_settlements_closed_by_users FOREIGN KEY(closed_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE contact_messages (
	full_name VARCHAR(120) NOT NULL, 
	phone VARCHAR(15), 
	email VARCHAR(190), 
	topic VARCHAR(40) NOT NULL, 
	order_code VARCHAR(20), 
	message TEXT NOT NULL, 
	status ENUM('NEW','IN_PROGRESS','RESOLVED') NOT NULL, 
	handled_by BIGINT, 
	resolution_note TEXT, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_contact_messages PRIMARY KEY (id), 
	CONSTRAINT fk_contact_messages_handled_by_users FOREIGN KEY(handled_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE content_pages (
	slug VARCHAR(60) NOT NULL, 
	title VARCHAR(160) NOT NULL, 
	body_md TEXT NOT NULL, 
	updated_by BIGINT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_content_pages PRIMARY KEY (slug), 
	CONSTRAINT fk_content_pages_updated_by_users FOREIGN KEY(updated_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE data_requests (
	user_id BIGINT NOT NULL, 
	type ENUM('EXPORT','DELETE') NOT NULL, 
	status ENUM('PENDING','DONE','REJECTED') NOT NULL, 
	resolved_by BIGINT, 
	resolved_at DATETIME, 
	note VARCHAR(255), 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_data_requests PRIMARY KEY (id), 
	CONSTRAINT fk_data_requests_user_id_users FOREIGN KEY(user_id) REFERENCES users (id), 
	CONSTRAINT fk_data_requests_resolved_by_users FOREIGN KEY(resolved_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE flash_sales (
	name VARCHAR(120) NOT NULL, 
	slot ENUM('MORNING','AFTERNOON','LATE','CUSTOM') NOT NULL, 
	starts_at DATETIME NOT NULL, 
	ends_at DATETIME NOT NULL, 
	status ENUM('SCHEDULED','RUNNING','ENDED','STOPPED') NOT NULL, 
	created_by BIGINT, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_flash_sales PRIMARY KEY (id), 
	CONSTRAINT fk_flash_sales_created_by_users FOREIGN KEY(created_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_flash_sales_ends_at ON flash_sales (ends_at);
CREATE INDEX ix_flash_sales_starts_at ON flash_sales (starts_at);

CREATE TABLE goods_receipts (
	code VARCHAR(20) NOT NULL, 
	supplier_id BIGINT NOT NULL, 
	status ENUM('DRAFT','RECEIVED','CANCELLED') NOT NULL, 
	total_amount BIGINT NOT NULL, 
	paid_amount BIGINT NOT NULL, 
	created_by BIGINT, 
	approved_by BIGINT, 
	approved_at DATETIME, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_goods_receipts PRIMARY KEY (id), 
	CONSTRAINT uq_goods_receipts_code UNIQUE (code), 
	CONSTRAINT fk_goods_receipts_supplier_id_suppliers FOREIGN KEY(supplier_id) REFERENCES suppliers (id), 
	CONSTRAINT fk_goods_receipts_created_by_users FOREIGN KEY(created_by) REFERENCES users (id), 
	CONSTRAINT fk_goods_receipts_approved_by_users FOREIGN KEY(approved_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE orders (
	code VARCHAR(20) NOT NULL COMMENT 'DH0001…', 
	customer_id BIGINT COMMENT 'NULL = khách vãng lai', 
	guest_token_hash VARCHAR(64) COMMENT 'token xem đơn của khách vãng lai (lưu hash)', 
	channel ENUM('WEB','PHONE','COUNTER') NOT NULL, 
	status ENUM('PENDING_PAYMENT','PENDING_CONFIRMATION','CONFIRMED','PREPARING','SHIPPING','READY_FOR_PICKUP','DELIVERED','DELIVERY_FAILED','COMPLETED','CANCELLED','RETURN_REQUESTED','RETURN_APPROVED','RETURN_REJECTED') NOT NULL, 
	payment_method ENUM('COD','MOCKPAY','VIETQR') NOT NULL, 
	payment_status ENUM('UNPAID','PENDING','PAID','FAILED','CANCELLED','EXPIRED','NEEDS_REVIEW','REFUNDED') NOT NULL, 
	receiver_name VARCHAR(120) NOT NULL, 
	phone VARCHAR(15) NOT NULL, 
	province_code VARCHAR(10) NOT NULL, 
	ward_code VARCHAR(40) NOT NULL, 
	street VARCHAR(255), 
	delivery_type ENUM('SLOT','EXPRESS','PICKUP') NOT NULL, 
	slot_code VARCHAR(10), 
	delivery_date DATE, 
	pickup_time VARCHAR(40), 
	out_of_stock_option ENUM('REPLACE','CALL','REMOVE') NOT NULL, 
	note VARCHAR(500), 
	subtotal BIGINT NOT NULL, 
	shipping_fee BIGINT NOT NULL, 
	vat_amount BIGINT NOT NULL, 
	total BIGINT NOT NULL, 
	cogs_amount BIGINT NOT NULL COMMENT 'giá vốn hàng bán, chốt khi xuất kho', 
	cancel_reason VARCHAR(255), 
	is_fake BOOL NOT NULL, 
	delivered_at DATETIME COMMENT 'doanh thu ghi nhận khi DELIVERED (BR-FIN-06)', 
	completed_at DATETIME, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_orders PRIMARY KEY (id), 
	CONSTRAINT uq_orders_code UNIQUE (code), 
	CONSTRAINT fk_orders_customer_id_users FOREIGN KEY(customer_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_orders_customer_id ON orders (customer_id);
CREATE INDEX ix_orders_delivered_at ON orders (delivered_at);
CREATE INDEX ix_orders_delivery_date ON orders (delivery_date);
CREATE INDEX ix_orders_phone ON orders (phone);
CREATE INDEX ix_orders_status ON orders (status);

CREATE TABLE products (
	sku VARCHAR(40) NOT NULL, 
	barcode VARCHAR(20), 
	slug VARCHAR(120) NOT NULL, 
	name VARCHAR(160) NOT NULL, 
	short_description VARCHAR(255), 
	description TEXT, 
	category_id BIGINT NOT NULL, 
	supplier_id BIGINT, 
	pack_size INTEGER NOT NULL, 
	pack_unit VARCHAR(10) NOT NULL, 
	sell_unit VARCHAR(20) NOT NULL, 
	pack_label VARCHAR(60) NOT NULL, 
	base_unit VARCHAR(10) NOT NULL, 
	base_per_pack INTEGER NOT NULL, 
	price BIGINT NOT NULL COMMENT 'VND, giá bán hiện hành', 
	image_url VARCHAR(500), 
	tone VARCHAR(9) COMMENT 'màu đại diện khi chưa có ảnh', 
	origin VARCHAR(160), 
	importer VARCHAR(160), 
	shelf_life_text VARCHAR(120), 
	storage VARCHAR(160), 
	certifications JSON, 
	attributes JSON, 
	tax_category ENUM('NONG_SAN_TUOI','NONG_SAN_SO_CHE','CHE_BIEN','KHAC') NOT NULL, 
	reorder_point INTEGER NOT NULL, 
	avg_cost BIGINT NOT NULL COMMENT 'giá vốn bình quân di động (BR-INV)', 
	status ENUM('ACTIVE','HIDDEN','DISCONTINUED') NOT NULL, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_products PRIMARY KEY (id), 
	CONSTRAINT uq_products_sku UNIQUE (sku), 
	CONSTRAINT uq_products_barcode UNIQUE (barcode), 
	CONSTRAINT uq_products_slug UNIQUE (slug), 
	CONSTRAINT fk_products_category_id_categories FOREIGN KEY(category_id) REFERENCES categories (id), 
	CONSTRAINT fk_products_supplier_id_suppliers FOREIGN KEY(supplier_id) REFERENCES suppliers (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_products_category_id ON products (category_id);
CREATE INDEX ix_products_name ON products (name);
CREATE INDEX ix_products_status ON products (status);

CREATE TABLE slot_bookings (
	delivery_date DATE NOT NULL, 
	slot_id BIGINT NOT NULL, 
	booked INTEGER NOT NULL, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	CONSTRAINT pk_slot_bookings PRIMARY KEY (id), 
	CONSTRAINT uq_slot_bookings_delivery_date UNIQUE (delivery_date, slot_id), 
	CONSTRAINT fk_slot_bookings_slot_id_delivery_slots FOREIGN KEY(slot_id) REFERENCES delivery_slots (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE stocktakes (
	code VARCHAR(20) NOT NULL, 
	status ENUM('DRAFT','APPROVED') NOT NULL, 
	created_by BIGINT, 
	approved_by BIGINT, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_stocktakes PRIMARY KEY (id), 
	CONSTRAINT uq_stocktakes_code UNIQUE (code), 
	CONSTRAINT fk_stocktakes_created_by_users FOREIGN KEY(created_by) REFERENCES users (id), 
	CONSTRAINT fk_stocktakes_approved_by_users FOREIGN KEY(approved_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE wards (
	code VARCHAR(40) NOT NULL, 
	province_code VARCHAR(10) NOT NULL, 
	name VARCHAR(120) NOT NULL, 
	served BOOL NOT NULL, 
	express BOOL NOT NULL, 
	CONSTRAINT pk_wards PRIMARY KEY (code), 
	CONSTRAINT fk_wards_province_code_provinces FOREIGN KEY(province_code) REFERENCES provinces (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_wards_province_code ON wards (province_code);

CREATE TABLE batches (
	product_id BIGINT NOT NULL, 
	batch_code VARCHAR(30) NOT NULL, 
	goods_receipt_id BIGINT, 
	received_at DATETIME NOT NULL, 
	expiry_date DATE, 
	qty_received INTEGER NOT NULL, 
	unit_cost BIGINT NOT NULL, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_batches PRIMARY KEY (id), 
	CONSTRAINT fk_batches_product_id_products FOREIGN KEY(product_id) REFERENCES products (id), 
	CONSTRAINT fk_batches_goods_receipt_id_goods_receipts FOREIGN KEY(goods_receipt_id) REFERENCES goods_receipts (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_batches_expiry_date ON batches (expiry_date);
CREATE INDEX ix_batches_product_id ON batches (product_id);

CREATE TABLE cart_items (
	user_id BIGINT NOT NULL, 
	product_id BIGINT NOT NULL, 
	qty INTEGER NOT NULL, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_cart_items PRIMARY KEY (id), 
	CONSTRAINT uq_cart_items_user_id UNIQUE (user_id, product_id), 
	CONSTRAINT fk_cart_items_user_id_users FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
	CONSTRAINT fk_cart_items_product_id_products FOREIGN KEY(product_id) REFERENCES products (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE cash_transactions (
	account ENUM('CASH','BANK','EWALLET_MOCK','COD_CLEARING') NOT NULL, 
	direction ENUM('IN','OUT') NOT NULL, 
	category VARCHAR(40) NOT NULL COMMENT 'THU_BAN_HANG, THU_PHI_GIAO, CHI_NHAP_HANG, CHI_PHI_CONG_TT, …', 
	amount BIGINT NOT NULL, 
	ref_type VARCHAR(30) NOT NULL, 
	ref_id BIGINT NOT NULL, 
	status ENUM('POSTED','PENDING_APPROVAL','REJECTED') NOT NULL, 
	reversal_of BIGINT, 
	period_id BIGINT, 
	created_by VARCHAR(190) NOT NULL, 
	approved_by BIGINT, 
	note VARCHAR(255), 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_cash_transactions PRIMARY KEY (id), 
	CONSTRAINT fk_cash_transactions_reversal_of_cash_transactions FOREIGN KEY(reversal_of) REFERENCES cash_transactions (id), 
	CONSTRAINT fk_cash_transactions_period_id_accounting_periods FOREIGN KEY(period_id) REFERENCES accounting_periods (id), 
	CONSTRAINT fk_cash_transactions_approved_by_users FOREIGN KEY(approved_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_cash_transactions_account ON cash_transactions (account);

CREATE TABLE cod_settlement_lines (
	settlement_id BIGINT NOT NULL, 
	order_id BIGINT NOT NULL, 
	cod_amount BIGINT NOT NULL, 
	freight BIGINT NOT NULL, 
	cod_fee BIGINT NOT NULL, 
	expected_net BIGINT NOT NULL, 
	actual_net BIGINT, 
	status ENUM('PENDING','MATCHED','SHORT','OVER') NOT NULL, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	CONSTRAINT pk_cod_settlement_lines PRIMARY KEY (id), 
	CONSTRAINT fk_cod_settlement_lines_settlement_id_cod_settlements FOREIGN KEY(settlement_id) REFERENCES cod_settlements (id) ON DELETE CASCADE, 
	CONSTRAINT uq_cod_settlement_lines_order_id UNIQUE (order_id), 
	CONSTRAINT fk_cod_settlement_lines_order_id_orders FOREIGN KEY(order_id) REFERENCES orders (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_cod_settlement_lines_settlement_id ON cod_settlement_lines (settlement_id);

CREATE TABLE flash_sale_items (
	flash_sale_id BIGINT NOT NULL, 
	product_id BIGINT NOT NULL, 
	sale_price BIGINT NOT NULL, 
	quota INTEGER NOT NULL, 
	sold INTEGER NOT NULL COMMENT 'tăng nguyên tử: UPDATE … SET sold = sold + :q WHERE sold + :q <= quota', 
	per_customer_limit SMALLINT NOT NULL, 
	below_cost_approved_by BIGINT, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	CONSTRAINT pk_flash_sale_items PRIMARY KEY (id), 
	CONSTRAINT fk_flash_sale_items_flash_sale_id_flash_sales FOREIGN KEY(flash_sale_id) REFERENCES flash_sales (id) ON DELETE CASCADE, 
	CONSTRAINT fk_flash_sale_items_product_id_products FOREIGN KEY(product_id) REFERENCES products (id), 
	CONSTRAINT fk_flash_sale_items_below_cost_approved_by_users FOREIGN KEY(below_cost_approved_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_flash_sale_items_flash_sale_id ON flash_sale_items (flash_sale_id);

CREATE TABLE goods_receipt_lines (
	goods_receipt_id BIGINT NOT NULL, 
	product_id BIGINT NOT NULL, 
	batch_code VARCHAR(30) NOT NULL, 
	qty INTEGER NOT NULL, 
	unit_cost BIGINT NOT NULL, 
	expiry_date DATE, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	CONSTRAINT pk_goods_receipt_lines PRIMARY KEY (id), 
	CONSTRAINT fk_goods_receipt_lines_goods_receipt_id_goods_receipts FOREIGN KEY(goods_receipt_id) REFERENCES goods_receipts (id) ON DELETE CASCADE, 
	CONSTRAINT fk_goods_receipt_lines_product_id_products FOREIGN KEY(product_id) REFERENCES products (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_goods_receipt_lines_goods_receipt_id ON goods_receipt_lines (goods_receipt_id);

CREATE TABLE order_status_history (
	order_id BIGINT NOT NULL, 
	from_status ENUM('PENDING_PAYMENT','PENDING_CONFIRMATION','CONFIRMED','PREPARING','SHIPPING','READY_FOR_PICKUP','DELIVERED','DELIVERY_FAILED','COMPLETED','CANCELLED','RETURN_REQUESTED','RETURN_APPROVED','RETURN_REJECTED'), 
	to_status ENUM('PENDING_PAYMENT','PENDING_CONFIRMATION','CONFIRMED','PREPARING','SHIPPING','READY_FOR_PICKUP','DELIVERED','DELIVERY_FAILED','COMPLETED','CANCELLED','RETURN_REQUESTED','RETURN_APPROVED','RETURN_REJECTED') NOT NULL, 
	note VARCHAR(255), 
	actor VARCHAR(190) NOT NULL COMMENT 'email nhân viên / ''customer'' / ''system'' / ''mockpay''', 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_order_status_history PRIMARY KEY (id), 
	CONSTRAINT fk_order_status_history_order_id_orders FOREIGN KEY(order_id) REFERENCES orders (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_order_status_history_order_id ON order_status_history (order_id);

CREATE TABLE payments (
	payment_ref VARCHAR(40) NOT NULL COMMENT 'MP-xxxx; khóa idempotent của webhook', 
	order_id BIGINT NOT NULL, 
	method ENUM('COD','MOCKPAY','VIETQR') NOT NULL, 
	amount BIGINT NOT NULL, 
	status ENUM('UNPAID','PENDING','PAID','FAILED','CANCELLED','EXPIRED','NEEDS_REVIEW','REFUNDED') NOT NULL, 
	expires_at DATETIME, 
	bank_txn_id VARCHAR(60) COMMENT 'VietQR: mã giao dịch ngân hàng, không trùng', 
	confirmed_by BIGINT, 
	paid_at DATETIME, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_payments PRIMARY KEY (id), 
	CONSTRAINT uq_payments_payment_ref UNIQUE (payment_ref), 
	CONSTRAINT fk_payments_order_id_orders FOREIGN KEY(order_id) REFERENCES orders (id), 
	CONSTRAINT uq_payments_bank_txn_id UNIQUE (bank_txn_id), 
	CONSTRAINT fk_payments_confirmed_by_users FOREIGN KEY(confirmed_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_payments_order_id ON payments (order_id);
CREATE INDEX ix_payments_status ON payments (status);

CREATE TABLE product_price_history (
	product_id BIGINT NOT NULL, 
	old_price BIGINT NOT NULL, 
	new_price BIGINT NOT NULL, 
	changed_by BIGINT, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_product_price_history PRIMARY KEY (id), 
	CONSTRAINT fk_product_price_history_product_id_products FOREIGN KEY(product_id) REFERENCES products (id), 
	CONSTRAINT fk_product_price_history_changed_by_users FOREIGN KEY(changed_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_product_price_history_product_id ON product_price_history (product_id);

CREATE TABLE receipts (
	code VARCHAR(30) NOT NULL, 
	order_id BIGINT NOT NULL, 
	issued_at DATETIME NOT NULL, 
	snapshot JSON NOT NULL COMMENT 'bản chụp nội dung phiếu lúc phát hành', 
	print_count INTEGER NOT NULL, 
	status ENUM('ISSUED','VOID') NOT NULL, 
	void_reason VARCHAR(255), 
	voided_by BIGINT, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_receipts PRIMARY KEY (id), 
	CONSTRAINT uq_receipts_code UNIQUE (code), 
	CONSTRAINT fk_receipts_order_id_orders FOREIGN KEY(order_id) REFERENCES orders (id), 
	CONSTRAINT fk_receipts_voided_by_users FOREIGN KEY(voided_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_receipts_order_id ON receipts (order_id);

CREATE TABLE recipe_ingredients (
	recipe_id BIGINT NOT NULL, 
	product_id BIGINT COMMENT 'NULL = nguyên liệu chưa có hàng', 
	display_name VARCHAR(120) NOT NULL, 
	qty_per_serving NUMERIC(10, 2) NOT NULL, 
	base_unit VARCHAR(10) NOT NULL, 
	display_text VARCHAR(120), 
	`role` ENUM('MAIN','SIDE','SEASONING') NOT NULL, 
	is_optional BOOL NOT NULL, 
	is_pantry BOOL NOT NULL COMMENT 'gia vị nhà thường có — không trừ điểm', 
	substitute_product_ids JSON, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	CONSTRAINT pk_recipe_ingredients PRIMARY KEY (id), 
	CONSTRAINT fk_recipe_ingredients_recipe_id_recipes FOREIGN KEY(recipe_id) REFERENCES recipes (id) ON DELETE CASCADE, 
	CONSTRAINT fk_recipe_ingredients_product_id_products FOREIGN KEY(product_id) REFERENCES products (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_recipe_ingredients_recipe_id ON recipe_ingredients (recipe_id);

CREATE TABLE return_requests (
	order_id BIGINT NOT NULL, 
	items JSON NOT NULL COMMENT '[{productId, qty, reason}]', 
	reason VARCHAR(255) NOT NULL, 
	photo_urls JSON, 
	resolution ENUM('REFUND','REPLACE') NOT NULL, 
	status ENUM('REQUESTED','APPROVED','REJECTED') NOT NULL, 
	refund_amount BIGINT NOT NULL, 
	decided_by BIGINT, 
	decision_note TEXT, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_return_requests PRIMARY KEY (id), 
	CONSTRAINT fk_return_requests_order_id_orders FOREIGN KEY(order_id) REFERENCES orders (id), 
	CONSTRAINT fk_return_requests_decided_by_users FOREIGN KEY(decided_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_return_requests_order_id ON return_requests (order_id);

CREATE TABLE reviews (
	order_id BIGINT NOT NULL, 
	product_id BIGINT NOT NULL, 
	customer_id BIGINT NOT NULL, 
	rating SMALLINT NOT NULL, 
	content TEXT, 
	image_urls JSON, 
	status ENUM('PENDING','APPROVED','HIDDEN') NOT NULL, 
	reply TEXT, 
	replied_at DATETIME, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_reviews PRIMARY KEY (id), 
	CONSTRAINT fk_reviews_order_id_orders FOREIGN KEY(order_id) REFERENCES orders (id), 
	CONSTRAINT fk_reviews_product_id_products FOREIGN KEY(product_id) REFERENCES products (id), 
	CONSTRAINT fk_reviews_customer_id_users FOREIGN KEY(customer_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_reviews_product_id ON reviews (product_id);
CREATE INDEX ix_reviews_status ON reviews (status);

CREATE TABLE stock_reservations (
	order_id BIGINT NOT NULL, 
	product_id BIGINT NOT NULL, 
	qty INTEGER NOT NULL, 
	expires_at DATETIME NOT NULL, 
	status ENUM('ACTIVE','CONSUMED','RELEASED','EXPIRED') NOT NULL, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_stock_reservations PRIMARY KEY (id), 
	CONSTRAINT fk_stock_reservations_order_id_orders FOREIGN KEY(order_id) REFERENCES orders (id), 
	CONSTRAINT fk_stock_reservations_product_id_products FOREIGN KEY(product_id) REFERENCES products (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_stock_reservations_expires_at ON stock_reservations (expires_at);
CREATE INDEX ix_stock_reservations_order_id ON stock_reservations (order_id);
CREATE INDEX ix_stock_reservations_product_id ON stock_reservations (product_id);

CREATE TABLE stocktake_lines (
	stocktake_id BIGINT NOT NULL, 
	product_id BIGINT NOT NULL, 
	system_qty INTEGER NOT NULL, 
	counted_qty INTEGER NOT NULL, 
	note VARCHAR(255), 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	CONSTRAINT pk_stocktake_lines PRIMARY KEY (id), 
	CONSTRAINT uq_stocktake_lines_stocktake_id UNIQUE (stocktake_id, product_id), 
	CONSTRAINT fk_stocktake_lines_stocktake_id_stocktakes FOREIGN KEY(stocktake_id) REFERENCES stocktakes (id) ON DELETE CASCADE, 
	CONSTRAINT fk_stocktake_lines_product_id_products FOREIGN KEY(product_id) REFERENCES products (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE wishlist_items (
	user_id BIGINT NOT NULL, 
	product_id BIGINT NOT NULL, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_wishlist_items PRIMARY KEY (id), 
	CONSTRAINT uq_wishlist_items_user_id UNIQUE (user_id, product_id), 
	CONSTRAINT fk_wishlist_items_user_id_users FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
	CONSTRAINT fk_wishlist_items_product_id_products FOREIGN KEY(product_id) REFERENCES products (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE order_items (
	order_id BIGINT NOT NULL, 
	product_id BIGINT NOT NULL, 
	name VARCHAR(160) NOT NULL COMMENT 'chụp lại tên lúc đặt', 
	pack_label VARCHAR(60) NOT NULL, 
	qty INTEGER NOT NULL, 
	regular_price BIGINT NOT NULL, 
	unit_price BIGINT NOT NULL, 
	is_flash_sale BOOL NOT NULL, 
	flash_sale_item_id BIGINT, 
	line_total BIGINT NOT NULL, 
	vat_rate SMALLINT NOT NULL COMMENT 'phần trăm', 
	vat_amount BIGINT NOT NULL, 
	cogs_amount BIGINT NOT NULL, 
	replaced_from_product_id BIGINT, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	CONSTRAINT pk_order_items PRIMARY KEY (id), 
	CONSTRAINT fk_order_items_order_id_orders FOREIGN KEY(order_id) REFERENCES orders (id) ON DELETE CASCADE, 
	CONSTRAINT fk_order_items_product_id_products FOREIGN KEY(product_id) REFERENCES products (id), 
	CONSTRAINT fk_order_items_flash_sale_item_id_flash_sale_items FOREIGN KEY(flash_sale_item_id) REFERENCES flash_sale_items (id), 
	CONSTRAINT fk_order_items_replaced_from_product_id_products FOREIGN KEY(replaced_from_product_id) REFERENCES products (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_order_items_order_id ON order_items (order_id);
CREATE INDEX ix_order_items_product_id ON order_items (product_id);

CREATE TABLE stock_disposals (
	code VARCHAR(20) NOT NULL, 
	product_id BIGINT NOT NULL, 
	batch_id BIGINT, 
	qty INTEGER NOT NULL, 
	reason VARCHAR(255) NOT NULL, 
	photo_url VARCHAR(500), 
	status ENUM('PENDING','APPROVED','REJECTED') NOT NULL, 
	requested_by BIGINT, 
	decided_by BIGINT, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	updated_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_stock_disposals PRIMARY KEY (id), 
	CONSTRAINT uq_stock_disposals_code UNIQUE (code), 
	CONSTRAINT fk_stock_disposals_product_id_products FOREIGN KEY(product_id) REFERENCES products (id), 
	CONSTRAINT fk_stock_disposals_batch_id_batches FOREIGN KEY(batch_id) REFERENCES batches (id), 
	CONSTRAINT fk_stock_disposals_requested_by_users FOREIGN KEY(requested_by) REFERENCES users (id), 
	CONSTRAINT fk_stock_disposals_decided_by_users FOREIGN KEY(decided_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE stock_movements (
	product_id BIGINT NOT NULL, 
	batch_id BIGINT, 
	type ENUM('NHAP_MUA','XUAT_BAN','TRA_HANG','HUY_HONG','KIEM_KE_THUA','KIEM_KE_THIEU','DIEU_CHINH') NOT NULL, 
	qty INTEGER NOT NULL COMMENT 'dương = vào kho, âm = ra kho', 
	unit_cost BIGINT NOT NULL, 
	ref_type VARCHAR(30) NOT NULL, 
	ref_id BIGINT NOT NULL, 
	reversal_of BIGINT, 
	created_by BIGINT, 
	note VARCHAR(255), 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_stock_movements PRIMARY KEY (id), 
	CONSTRAINT fk_stock_movements_product_id_products FOREIGN KEY(product_id) REFERENCES products (id), 
	CONSTRAINT fk_stock_movements_batch_id_batches FOREIGN KEY(batch_id) REFERENCES batches (id), 
	CONSTRAINT fk_stock_movements_reversal_of_stock_movements FOREIGN KEY(reversal_of) REFERENCES stock_movements (id), 
	CONSTRAINT fk_stock_movements_created_by_users FOREIGN KEY(created_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_stock_movements_product_id ON stock_movements (product_id);

CREATE TABLE supplier_payments (
	supplier_id BIGINT NOT NULL, 
	goods_receipt_id BIGINT, 
	amount BIGINT NOT NULL, 
	account ENUM('CASH','BANK','EWALLET_MOCK','COD_CLEARING') NOT NULL, 
	cash_transaction_id BIGINT NOT NULL, 
	created_by BIGINT, 
	id BIGINT NOT NULL AUTO_INCREMENT, 
	created_at DATETIME NOT NULL DEFAULT (now()), 
	CONSTRAINT pk_supplier_payments PRIMARY KEY (id), 
	CONSTRAINT fk_supplier_payments_supplier_id_suppliers FOREIGN KEY(supplier_id) REFERENCES suppliers (id), 
	CONSTRAINT fk_supplier_payments_goods_receipt_id_goods_receipts FOREIGN KEY(goods_receipt_id) REFERENCES goods_receipts (id), 
	CONSTRAINT fk_supplier_payments_cash_transaction_id_cash_transactions FOREIGN KEY(cash_transaction_id) REFERENCES cash_transactions (id), 
	CONSTRAINT fk_supplier_payments_created_by_users FOREIGN KEY(created_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE INDEX ix_supplier_payments_supplier_id ON supplier_payments (supplier_id);
