package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	_ "github.com/mattn/go-sqlite3" // 如果想免CGO，可以替换为 _ "github.com/glebarez/go-sqlite"
)

// 数据结构定义
type Dormitory struct {
	ID       string  `json:"id"`
	Name     string  `json:"name"`
	Capacity int     `json:"capacity"`
	Notes    string  `json:"notes"`
}

type Employee struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	Phone        string `json:"phone"`
	DormID       string `json:"dormId"`
	CheckInDate  string `json:"checkInDate"`
	CheckOutDate string `json:"checkOutDate,omitempty"`
}

type DormBill struct {
	ID              string  `json:"id"`
	DormID          string  `json:"dormId"`
	BillingPeriod   string  `json:"billingPeriod"`
	StartDate       string  `json:"startDate"`
	EndDate         string  `json:"endDate"`
	WaterCost       float64 `json:"waterCost"`
	ElectricityCost float64 `json:"electricityCost"`
}

type LoginRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

type LoginResponse struct {
	Success  bool   `json:"success"`
	Username string `json:"username"`
	Token    string `json:"token"`
	Message  string `json:"message"`
}

type APIError struct {
	Message string `json:"message"`
}

var db *sql.DB

func main() {
	// 1. 初始化 SQLite 数据库
	dbPath := "./dorm_utilities.db"
	var err error
	db, err = sql.Open("sqlite3", dbPath)
	if err != nil {
		log.Fatalf("无法打开数据库: %v", err)
	}
	defer db.Close()

	// 2. 检查并建立数据库表
	initDatabase()

	// 3. 定义路由 & 注册 CORS 中间件
	mux := http.NewServeMux()

	// 认证接口
	mux.HandleFunc("/api/login", handleLogin)

	// 宿舍房间管理接口
	mux.HandleFunc("/api/dorms", handleDorms)
	mux.HandleFunc("/api/dorms/", handleDormIndividual)

	// 员工名单管理接口
	mux.HandleFunc("/api/employees", handleEmployees)
	mux.HandleFunc("/api/employees/", handleEmployeeIndividual)

	// 原始水电账单接口
	mux.HandleFunc("/api/bills", handleBills)

	// 静态资源及网页入口路由
	mux.HandleFunc("/", handleStatic)

	// 4. 启动服务器
	port := "8080"
	if envPort := os.Getenv("PORT"); envPort != "" {
		port = envPort
	}
	fmt.Printf("Go 宿主后台服务正在运行，端口: http://localhost:%s\n", port)
	log.Fatal(http.ListenAndServe("0.0.0.0:"+port, corsMiddleware(mux)))
}

// CORS 跨域请求处理中间件
func corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")

		if r.Method == "OPTIONS" {
			w.WriteHeader(http.StatusOK)
			return
		}
		next.ServeHTTP(w, r)
	})
}

// 辅助函数：输出 JSON
func writeJSON(w http.ResponseWriter, status int, data interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(data)
}

// 辅助函数：解析路由中的 ID
func getIDFromURL(path string, prefix string) string {
	return strings.TrimPrefix(path, prefix)
}

// 数据库初始化
func initDatabase() {
	schemas := []string{
		`CREATE TABLE IF NOT EXISTS dormitories (
			id TEXT PRIMARY KEY,
			name TEXT NOT NULL UNIQUE,
			capacity INTEGER DEFAULT 4,
			notes TEXT
		);`,
		`CREATE TABLE IF NOT EXISTS employees (
			id TEXT PRIMARY KEY,
			name TEXT NOT NULL,
			phone TEXT,
			dorm_id TEXT,
			check_in_date TEXT NOT NULL,
			check_out_date TEXT,
			FOREIGN KEY (dorm_id) REFERENCES dormitories(id) ON DELETE SET NULL
		);`,
		`CREATE TABLE IF NOT EXISTS bills (
			id TEXT PRIMARY KEY,
			dorm_id TEXT NOT NULL,
			billing_period TEXT NOT NULL,
			start_date TEXT NOT NULL,
			end_date TEXT NOT NULL,
			water_cost REAL DEFAULT 0.0,
			electricity_cost REAL DEFAULT 0.0,
			FOREIGN KEY (dorm_id) REFERENCES dormitories(id) ON DELETE CASCADE,
			UNIQUE(dorm_id, billing_period)
		);`,
		`CREATE TABLE IF NOT EXISTS users (
			username TEXT PRIMARY KEY,
			password_hash TEXT NOT NULL,
			nickname TEXT
		);`,
		`INSERT OR IGNORE INTO users (username, password_hash, nickname) VALUES ('admin', 'admin123', '系统管理员');`,
	}

	for _, query := range schemas {
		_, err := db.Exec(query)
		if err != nil {
			log.Fatalf("执行初始化 SQL 失败: %v\nQuery: %s", err, query)
		}
	}
	fmt.Println("SQLite 数据库表结构初始化成功！")
}

// --- 认证接口处理器 ---
func handleLogin(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, APIError{Message: "只接受 POST 请求"})
		return
	}

	var req LoginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, APIError{Message: "无效的 JSON 数据"})
		return
	}

	var storedPassword string
	err := db.QueryRow("SELECT password_hash FROM users WHERE username = ?", req.Username).Scan(&storedPassword)
	if err == sql.ErrNoRows || storedPassword != req.Password {
		writeJSON(w, http.StatusUnauthorized, LoginResponse{Success: false, Message: "用户名或密码错误，请检查！(默认: admin / admin123)"})
		return
	} else if err != nil {
		writeJSON(w, http.StatusInternalServerError, APIError{Message: "数据库查询失败: " + err.Error()})
		return
	}

	token := fmt.Sprintf("mock-go-jwt-%d-%s", time.Now().Unix(), req.Username)
	writeJSON(w, http.StatusOK, LoginResponse{
		Success:  true,
		Username: req.Username,
		Token:    token,
		Message:  "登录成功",
	})
}

// --- 宿舍房间列表与新增 ---
func handleDorms(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		rows, err := db.Query("SELECT id, name, capacity, notes FROM dormitories")
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, APIError{Message: err.Error()})
			return
		}
		defer rows.Close()

		var list []Dormitory
		for rows.Next() {
			var d Dormitory
			var notes sql.NullString
			if err := rows.Scan(&d.ID, &d.Name, &d.Capacity, &notes); err != nil {
				writeJSON(w, http.StatusInternalServerError, APIError{Message: err.Error()})
				return
			}
			d.Notes = notes.String
			list = append(list, d)
		}
		if list == nil {
			list = []Dormitory{}
		}
		writeJSON(w, http.StatusOK, list)

	case http.MethodPost:
		bodyBytes, err := io.ReadAll(r.Body)
		if err != nil {
			writeJSON(w, http.StatusBadRequest, APIError{Message: "无法读取请求体"})
			return
		}

		var batch []Dormitory
		if err := json.Unmarshal(bodyBytes, &batch); err != nil {
			var single Dormitory
			if errS := json.Unmarshal(bodyBytes, &single); errS != nil {
				writeJSON(w, http.StatusBadRequest, APIError{Message: "无效的 JSON 数据，格式应为对象或数组"})
				return
			}
			batch = []Dormitory{single}
		}

		tx, err := db.Begin()
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, APIError{Message: err.Error()})
			return
		}
		stmt, err := tx.Prepare("INSERT INTO dormitories(id, name, capacity, notes) VALUES(?, ?, ?, ?)")
		if err != nil {
			tx.Rollback()
			writeJSON(w, http.StatusInternalServerError, APIError{Message: err.Error()})
			return
		}
		defer stmt.Close()

		now := time.Now().UnixNano()
		for i, d := range batch {
			id := d.ID
			if id == "" {
				id = fmt.Sprintf("dorm-%d-%d", now, i)
			}
			_, err = stmt.Exec(id, d.Name, d.Capacity, d.Notes)
			if err != nil {
				tx.Rollback()
				writeJSON(w, http.StatusBadRequest, APIError{Message: "存在重名宿舍或无效数据: " + err.Error()})
				return
			}
		}
		tx.Commit()
		writeJSON(w, http.StatusCreated, map[string]interface{}{"success": true, "count": len(batch)})
	}
}

// --- 宿舍房间的修改与删除 ---
func handleDormIndividual(w http.ResponseWriter, r *http.Request) {
	id := getIDFromURL(r.URL.Path, "/api/dorms/")
	if id == "" {
		writeJSON(w, http.StatusBadRequest, APIError{Message: "ID 不能为空"})
		return
	}

	switch r.Method {
	case http.MethodPut:
		var d Dormitory
		if err := json.NewDecoder(r.Body).Decode(&d); err != nil {
			writeJSON(w, http.StatusBadRequest, APIError{Message: "无效参数"})
			return
		}
		_, err := db.Exec("UPDATE dormitories SET name = ?, capacity = ?, notes = ? WHERE id = ?", d.Name, d.Capacity, d.Notes, id)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, APIError{Message: err.Error()})
			return
		}
		d.ID = id
		writeJSON(w, http.StatusOK, d)

	case http.MethodDelete:
		_, err := db.Exec("DELETE FROM dormitories WHERE id = ?", id)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, APIError{Message: err.Error()})
			return
		}
		_, _ = db.Exec("DELETE FROM bills WHERE dorm_id = ?", id)
		writeJSON(w, http.StatusOK, map[string]string{"id": id, "status": "deleted"})
	}
}

// --- 职工名单列表与新增/批量导入 ---
func handleEmployees(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		rows, err := db.Query("SELECT id, name, phone, dorm_id, check_in_date, check_out_date FROM employees")
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, APIError{Message: err.Error()})
			return
		}
		defer rows.Close()

		var list []Employee
		for rows.Next() {
			var emp Employee
			var phone, dormID, checkOut sql.NullString
			if err := rows.Scan(&emp.ID, &emp.Name, &phone, &dormID, &emp.CheckInDate, &checkOut); err != nil {
				writeJSON(w, http.StatusInternalServerError, APIError{Message: err.Error()})
				return
			}
			emp.Phone = phone.String
			emp.DormID = dormID.String
			emp.CheckOutDate = checkOut.String
			list = append(list, emp)
		}
		if list == nil {
			list = []Employee{}
		}
		writeJSON(w, http.StatusOK, list)

	case http.MethodPost:
		bodyBytes, err := io.ReadAll(r.Body)
		if err != nil {
			writeJSON(w, http.StatusBadRequest, APIError{Message: "无法读取请求体"})
			return
		}

		var emps []Employee
		if err := json.Unmarshal(bodyBytes, &emps); err != nil {
			var single Employee
			if errS := json.Unmarshal(bodyBytes, &single); errS != nil {
				writeJSON(w, http.StatusBadRequest, APIError{Message: "无效的 JSON 数据，格式应为对象或数组"})
				return
			}
			emps = []Employee{single}
		}

		tx, err := db.Begin()
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, APIError{Message: err.Error()})
			return
		}

		stmt, err := tx.Prepare("INSERT INTO employees(id, name, phone, dorm_id, check_in_date, check_out_date) VALUES(?, ?, ?, ?, ?, ?)")
		if err != nil {
			tx.Rollback()
			writeJSON(w, http.StatusInternalServerError, APIError{Message: err.Error()})
			return
		}
		defer stmt.Close()

		now := time.Now().UnixNano()
		for i, emp := range emps {
			id := emp.ID
			if id == "" {
				id = fmt.Sprintf("emp-%d-%d", now, i)
			}
			var phoneVal, checkOutVal interface{}
			if emp.Phone != "" {
				phoneVal = emp.Phone
			}
			if emp.CheckOutDate != "" {
				checkOutVal = emp.CheckOutDate
			}
			_, err = stmt.Exec(id, emp.Name, phoneVal, emp.DormID, emp.CheckInDate, checkOutVal)
			if err != nil {
				tx.Rollback()
				writeJSON(w, http.StatusBadRequest, APIError{Message: "数据插入失败: " + err.Error()})
				return
			}
		}
		tx.Commit()
		writeJSON(w, http.StatusCreated, map[string]interface{}{"success": true, "count": len(emps)})
	}
}

// --- 职工单条记录的修改与删除 ---
func handleEmployeeIndividual(w http.ResponseWriter, r *http.Request) {
	id := getIDFromURL(r.URL.Path, "/api/employees/")
	if id == "" {
		writeJSON(w, http.StatusBadRequest, APIError{Message: "ID 不能为空"})
		return
	}

	switch r.Method {
	case http.MethodPut:
		var emp Employee
		if err := json.NewDecoder(r.Body).Decode(&emp); err != nil {
			writeJSON(w, http.StatusBadRequest, APIError{Message: "无效参数"})
			return
		}
		var phoneVal, checkOutVal interface{}
		if emp.Phone != "" {
			phoneVal = emp.Phone
		}
		if emp.CheckOutDate != "" {
			checkOutVal = emp.CheckOutDate
		}
		_, err := db.Exec("UPDATE employees SET name = ?, phone = ?, dorm_id = ?, check_in_date = ?, check_out_date = ? WHERE id = ?",
			emp.Name, phoneVal, emp.DormID, emp.CheckInDate, checkOutVal, id)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, APIError{Message: err.Error()})
			return
		}
		emp.ID = id
		writeJSON(w, http.StatusOK, emp)

	case http.MethodDelete:
		_, err := db.Exec("DELETE FROM employees WHERE id = ?", id)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, APIError{Message: err.Error()})
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"id": id, "status": "deleted"})
	}
}

// --- 水电账单批量保存与查询 ---
func handleBills(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		rows, err := db.Query("SELECT id, dorm_id, billing_period, start_date, end_date, water_cost, electricity_cost FROM bills")
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, APIError{Message: err.Error()})
			return
		}
		defer rows.Close()

		var list []DormBill
		for rows.Next() {
			var b DormBill
			if err := rows.Scan(&b.ID, &b.DormID, &b.BillingPeriod, &b.StartDate, &b.EndDate, &b.WaterCost, &b.ElectricityCost); err != nil {
				writeJSON(w, http.StatusInternalServerError, APIError{Message: err.Error()})
				return
			}
			list = append(list, b)
		}
		if list == nil {
			list = []DormBill{}
		}
		writeJSON(w, http.StatusOK, list)

	case http.MethodPost:
		var bills []DormBill
		if err := json.NewDecoder(r.Body).Decode(&bills); err != nil {
			writeJSON(w, http.StatusBadRequest, APIError{Message: "参数无效"})
			return
		}

		if len(bills) == 0 {
			writeJSON(w, http.StatusOK, map[string]string{"status": "empty"})
			return
		}

		tx, err := db.Begin()
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, APIError{Message: err.Error()})
			return
		}

		period := bills[0].BillingPeriod
		_, _ = tx.Exec("DELETE FROM bills WHERE billing_period = ?", period)

		stmt, _ := tx.Prepare("INSERT INTO bills(id, dorm_id, billing_period, start_date, end_date, water_cost, electricity_cost) VALUES(?, ?, ?, ?, ?, ?, ?)")
		now := time.Now().UnixNano()
		for i, b := range bills {
			id := fmt.Sprintf("bill-%d-%d", now, i)
			_, err = stmt.Exec(id, b.DormID, b.BillingPeriod, b.StartDate, b.EndDate, b.WaterCost, b.ElectricityCost)
			if err != nil {
				tx.Rollback()
				writeJSON(w, http.StatusBadRequest, APIError{Message: "账单保存失败: " + err.Error()})
				return
			}
		}
		tx.Commit()
		writeJSON(w, http.StatusOK, map[string]interface{}{"success": true, "count": len(bills)})
	}
}

// 静态文件与 SPA 路由处理器
func handleStatic(w http.ResponseWriter, r *http.Request) {
	if strings.HasPrefix(r.URL.Path, "/api/") {
		writeJSON(w, http.StatusNotFound, APIError{Message: "API 接口路径不存在"})
		return
	}

	possiblePaths := []string{
		"../dist", // 从 go-backend/ 目录下运行时访问上级的 dist
		"./dist",  // 从项目根目录运行时访问
	}

	var staticDir string
	for _, p := range possiblePaths {
		if info, err := os.Stat(p); err == nil && info.IsDir() {
			staticDir = p
			break
		}
	}

	// 引导向导页面
	if staticDir == "" {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.WriteHeader(http.StatusOK)
		fmt.Fprintf(w, `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>宿舍水电水电财务分摊系统 - 后台服务已就绪</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background-color: #f8fafc; color: #1e293b; display: flex; flex-direction: column; justify-content: center; align-items: center; min-height: 100vh; margin: 0; padding: 20px; text-align: center; }
        .card { background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 40px; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1); max-w: 600px; width: 100%%; }
        .icon-box { background-color: #e0e7ff; color: #4f46e5; width: 64px; height: 64px; border-radius: 16px; display: flex; align-items: center; justify-content: center; margin: 0 auto 24px; font-size: 32px; }
        h1 { font-size: 24px; font-weight: 800; color: #0f172a; margin-top: 0; margin-bottom: 8px; }
        p { font-size: 14px; color: #64748b; line-height: 1.6; margin-bottom: 24px; }
        .steps { text-align: left; background-color: #f1f5f9; padding: 20px; border-radius: 12px; margin-bottom: 24px; font-size: 13px; font-family: monospace; }
        .step-title { font-weight: bold; color: #334155; margin-bottom: 8px; font-family: sans-serif; }
        .btn { display: inline-block; background-color: #4f46e5; color: #ffffff; font-size: 14px; font-weight: 600; padding: 12px 24px; border-radius: 8px; text-decoration: none; }
    </style>
</head>
<body>
    <div class="card">
        <div class="icon-box">⚡</div>
        <h1>Go 后端服务运行成功！</h1>
        <p>您已经成功编译并启动了 Go 后台服务。为了能在浏览器里看到并使用完整的后台界面和登录系统，您需要先编译 React 前端静态资源：</p>
        <div class="steps">
            <div class="step-title">请在根目录下（或新开一个终端窗口）执行：</div>
            1. npm run build  (执行前端打包，构建生成 dist 目录)<br>
            2. 刷新此页面，即可正常加载登录及所有操作页面！
        </div>
        <p style="font-size: 12px; color: #94a3b8; margin: 0;">API 接口功能正常可用：<a href="/api/dorms" style="color: #4f46e5; text-decoration: none;">/api/dorms</a></p>
    </div>
</body>
</html>`)
		return
	}

	cleanPath := filepath.Clean(r.URL.Path)
	if strings.Contains(cleanPath, "..") {
		http.Error(w, "Access Denied", http.StatusForbidden)
		return
	}

	filePath := filepath.Join(staticDir, cleanPath)

	info, err := os.Stat(filePath)
	if err != nil || info.IsDir() {
		http.ServeFile(w, r, filepath.Join(staticDir, "index.html"))
		return
	}

	http.ServeFile(w, r, filePath)
}
