-- 宿舍水电分摊系统 - SQLite 数据库结构

-- 1. 宿舍房号表
CREATE TABLE IF NOT EXISTS dormitories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    capacity INTEGER DEFAULT 4,
    notes TEXT
);

-- 2. 职工名单表
CREATE TABLE IF NOT EXISTS employees (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT,
    dorm_id TEXT,
    check_in_date TEXT NOT NULL, -- 格式：YYYY-MM-DD
    check_out_date TEXT,          -- 格式：YYYY-MM-DD, 留空表示在宿
    FOREIGN KEY (dorm_id) REFERENCES dormitories(id) ON DELETE SET NULL
);

-- 3. 原始水电账单表
CREATE TABLE IF NOT EXISTS bills (
    id TEXT PRIMARY KEY,
    dorm_id TEXT NOT NULL,
    billing_period TEXT NOT NULL,  -- 格式：YYYY-MM
    start_date TEXT NOT NULL,      -- 账单计费起始日 YYYY-MM-DD
    end_date TEXT NOT NULL,        -- 账单计费截止日 YYYY-MM-DD
    water_cost REAL DEFAULT 0.0,
    electricity_cost REAL DEFAULT 0.0,
    FOREIGN KEY (dorm_id) REFERENCES dormitories(id) ON DELETE CASCADE,
    UNIQUE(dorm_id, billing_period)
);

-- 4. 系统用户表（用于登录验证）
CREATE TABLE IF NOT EXISTS users (
    username TEXT PRIMARY KEY,
    password_hash TEXT NOT NULL,
    nickname TEXT
);

-- 初始化默认管理员账户
-- 默认账号: admin, 默认密码: admin123
INSERT OR IGNORE INTO users (username, password_hash, nickname) 
VALUES ('admin', 'admin123', '系统管理员');
