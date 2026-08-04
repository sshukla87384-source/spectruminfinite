'use strict';
/**
 * Schema. DDL is the only place the two engines legitimately diverge
 * (AUTO_INCREMENT vs AUTOINCREMENT, engine clauses, index syntax), so it is
 * written twice and kept side by side to make drift obvious.
 *
 * Structured page content (problem items, deliverable groups, pricing tiers,
 * FAQs) is stored as JSON in a TEXT column rather than a native JSON type,
 * because MariaDB and MySQL differ in how they handle JSON columns and
 * Hostinger may hand you either.
 */

const TABLES = [
  'users', 'pages', 'settings', 'media', 'menus',
  'leads', 'tickets', 'notes', 'activity', 'sessions',
];

const mysql = `
CREATE TABLE IF NOT EXISTS \`users\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`name\` VARCHAR(160) NOT NULL,
  \`email\` VARCHAR(190) NOT NULL UNIQUE,
  \`password_hash\` VARCHAR(255) NOT NULL,
  \`role\` VARCHAR(20) NOT NULL,
  \`active\` TINYINT NOT NULL DEFAULT 1,
  \`created_at\` DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS \`pages\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`type\` VARCHAR(20) NOT NULL,
  \`slug\` VARCHAR(190) NOT NULL,
  \`nav_label\` VARCHAR(190) NOT NULL,
  \`title\` VARCHAR(255) NOT NULL,
  \`meta_title\` VARCHAR(255) NULL,
  \`meta_desc\` TEXT NULL,
  \`eyebrow\` VARCHAR(190) NULL,
  \`h1\` TEXT NULL,
  \`lede\` TEXT NULL,
  \`accent\` VARCHAR(20) NULL,
  \`pillar\` VARCHAR(30) NULL,
  \`hero_image\` VARCHAR(255) NULL,
  \`body\` LONGTEXT NULL,
  \`status\` VARCHAR(12) NOT NULL DEFAULT 'published',
  \`sort_order\` INT NOT NULL DEFAULT 0,
  \`created_at\` DATETIME NOT NULL,
  \`updated_at\` DATETIME NOT NULL,
  UNIQUE KEY \`uq_pages_type_slug\` (\`type\`, \`slug\`),
  KEY \`ix_pages_type_status\` (\`type\`, \`status\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS \`settings\` (
  \`skey\` VARCHAR(120) NOT NULL PRIMARY KEY,
  \`svalue\` LONGTEXT NULL,
  \`updated_at\` DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS \`media\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`filename\` VARCHAR(255) NOT NULL,
  \`original_name\` VARCHAR(255) NULL,
  \`mime\` VARCHAR(100) NULL,
  \`bytes\` INT NOT NULL DEFAULT 0,
  \`alt\` VARCHAR(255) NULL,
  \`uploaded_by\` INT NULL,
  \`created_at\` DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS \`menus\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`location\` VARCHAR(30) NOT NULL,
  \`label\` VARCHAR(190) NOT NULL,
  \`href\` VARCHAR(255) NOT NULL,
  \`parent_id\` INT NULL,
  \`sort_order\` INT NOT NULL DEFAULT 0,
  KEY \`ix_menus_location\` (\`location\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS \`leads\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`name\` VARCHAR(190) NOT NULL,
  \`email\` VARCHAR(190) NOT NULL,
  \`phone\` VARCHAR(60) NULL,
  \`company\` VARCHAR(190) NULL,
  \`service\` VARCHAR(120) NULL,
  \`message\` TEXT NULL,
  \`source_page\` VARCHAR(255) NULL,
  \`status\` VARCHAR(20) NOT NULL DEFAULT 'new',
  \`value\` DOUBLE NOT NULL DEFAULT 0,
  \`owner_id\` INT NULL,
  \`created_at\` DATETIME NOT NULL,
  \`updated_at\` DATETIME NOT NULL,
  KEY \`ix_leads_status\` (\`status\`),
  KEY \`ix_leads_created\` (\`created_at\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS \`tickets\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`ref\` VARCHAR(30) NULL,
  \`lead_id\` INT NULL,
  \`title\` VARCHAR(255) NOT NULL,
  \`job_type\` VARCHAR(80) NOT NULL,
  \`description\` TEXT NULL,
  \`status\` VARCHAR(20) NOT NULL DEFAULT 'intake',
  \`priority\` VARCHAR(12) NOT NULL DEFAULT 'normal',
  \`owner_id\` INT NULL,
  \`due_at\` VARCHAR(20) NULL,
  \`attachment\` VARCHAR(500) NULL,
  \`created_at\` DATETIME NOT NULL,
  \`updated_at\` DATETIME NOT NULL,
  KEY \`ix_tickets_status\` (\`status\`),
  KEY \`ix_tickets_owner\` (\`owner_id\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS \`notes\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`entity_type\` VARCHAR(20) NOT NULL,
  \`entity_id\` INT NOT NULL,
  \`user_id\` INT NULL,
  \`body\` TEXT NOT NULL,
  \`created_at\` DATETIME NOT NULL,
  KEY \`ix_notes_entity\` (\`entity_type\`, \`entity_id\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS \`sessions\` (
  \`sid\` VARCHAR(190) NOT NULL PRIMARY KEY,
  \`data\` LONGTEXT NOT NULL,
  \`expires_at\` DATETIME NOT NULL,
  KEY \`ix_sessions_expires\` (\`expires_at\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS \`activity\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`entity_type\` VARCHAR(30) NOT NULL,
  \`entity_id\` INT NULL,
  \`user_id\` INT NULL,
  \`action\` VARCHAR(60) NOT NULL,
  \`detail\` TEXT NULL,
  \`created_at\` DATETIME NOT NULL,
  KEY \`ix_activity_created\` (\`created_at\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

const sqlite = `
CREATE TABLE IF NOT EXISTS \`users\` (
  \`id\` INTEGER PRIMARY KEY AUTOINCREMENT,
  \`name\` TEXT NOT NULL,
  \`email\` TEXT NOT NULL UNIQUE,
  \`password_hash\` TEXT NOT NULL,
  \`role\` TEXT NOT NULL,
  \`active\` INTEGER NOT NULL DEFAULT 1,
  \`created_at\` TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS \`pages\` (
  \`id\` INTEGER PRIMARY KEY AUTOINCREMENT,
  \`type\` TEXT NOT NULL,
  \`slug\` TEXT NOT NULL,
  \`nav_label\` TEXT NOT NULL,
  \`title\` TEXT NOT NULL,
  \`meta_title\` TEXT,
  \`meta_desc\` TEXT,
  \`eyebrow\` TEXT,
  \`h1\` TEXT,
  \`lede\` TEXT,
  \`accent\` TEXT,
  \`pillar\` TEXT,
  \`hero_image\` TEXT,
  \`body\` TEXT,
  \`status\` TEXT NOT NULL DEFAULT 'published',
  \`sort_order\` INTEGER NOT NULL DEFAULT 0,
  \`created_at\` TEXT NOT NULL,
  \`updated_at\` TEXT NOT NULL,
  UNIQUE (\`type\`, \`slug\`)
);
CREATE INDEX IF NOT EXISTS \`ix_pages_type_status\` ON \`pages\` (\`type\`, \`status\`);

CREATE TABLE IF NOT EXISTS \`settings\` (
  \`skey\` TEXT NOT NULL PRIMARY KEY,
  \`svalue\` TEXT,
  \`updated_at\` TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS \`media\` (
  \`id\` INTEGER PRIMARY KEY AUTOINCREMENT,
  \`filename\` TEXT NOT NULL,
  \`original_name\` TEXT,
  \`mime\` TEXT,
  \`bytes\` INTEGER NOT NULL DEFAULT 0,
  \`alt\` TEXT,
  \`uploaded_by\` INTEGER,
  \`created_at\` TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS \`menus\` (
  \`id\` INTEGER PRIMARY KEY AUTOINCREMENT,
  \`location\` TEXT NOT NULL,
  \`label\` TEXT NOT NULL,
  \`href\` TEXT NOT NULL,
  \`parent_id\` INTEGER,
  \`sort_order\` INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS \`ix_menus_location\` ON \`menus\` (\`location\`);

CREATE TABLE IF NOT EXISTS \`leads\` (
  \`id\` INTEGER PRIMARY KEY AUTOINCREMENT,
  \`name\` TEXT NOT NULL,
  \`email\` TEXT NOT NULL,
  \`phone\` TEXT,
  \`company\` TEXT,
  \`service\` TEXT,
  \`message\` TEXT,
  \`source_page\` TEXT,
  \`status\` TEXT NOT NULL DEFAULT 'new',
  \`value\` REAL NOT NULL DEFAULT 0,
  \`owner_id\` INTEGER,
  \`created_at\` TEXT NOT NULL,
  \`updated_at\` TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS \`ix_leads_status\` ON \`leads\` (\`status\`);
CREATE INDEX IF NOT EXISTS \`ix_leads_created\` ON \`leads\` (\`created_at\`);

CREATE TABLE IF NOT EXISTS \`tickets\` (
  \`id\` INTEGER PRIMARY KEY AUTOINCREMENT,
  \`ref\` TEXT,
  \`lead_id\` INTEGER,
  \`title\` TEXT NOT NULL,
  \`job_type\` TEXT NOT NULL,
  \`description\` TEXT,
  \`status\` TEXT NOT NULL DEFAULT 'intake',
  \`priority\` TEXT NOT NULL DEFAULT 'normal',
  \`owner_id\` INTEGER,
  \`due_at\` TEXT,
  \`attachment\` TEXT,
  \`created_at\` TEXT NOT NULL,
  \`updated_at\` TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS \`ix_tickets_status\` ON \`tickets\` (\`status\`);
CREATE INDEX IF NOT EXISTS \`ix_tickets_owner\` ON \`tickets\` (\`owner_id\`);

CREATE TABLE IF NOT EXISTS \`notes\` (
  \`id\` INTEGER PRIMARY KEY AUTOINCREMENT,
  \`entity_type\` TEXT NOT NULL,
  \`entity_id\` INTEGER NOT NULL,
  \`user_id\` INTEGER,
  \`body\` TEXT NOT NULL,
  \`created_at\` TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS \`ix_notes_entity\` ON \`notes\` (\`entity_type\`, \`entity_id\`);

CREATE TABLE IF NOT EXISTS \`sessions\` (
  \`sid\` TEXT NOT NULL PRIMARY KEY,
  \`data\` TEXT NOT NULL,
  \`expires_at\` TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS \`ix_sessions_expires\` ON \`sessions\` (\`expires_at\`);

CREATE TABLE IF NOT EXISTS \`activity\` (
  \`id\` INTEGER PRIMARY KEY AUTOINCREMENT,
  \`entity_type\` TEXT NOT NULL,
  \`entity_id\` INTEGER,
  \`user_id\` INTEGER,
  \`action\` TEXT NOT NULL,
  \`detail\` TEXT,
  \`created_at\` TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS \`ix_activity_created\` ON \`activity\` (\`created_at\`);
`;

async function migrate(db) {
  await db.exec(db.dialect === 'mysql' ? mysql : sqlite);
}

module.exports = { migrate, mysql, sqlite, TABLES };
