const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');

const app = express();
app.use(express.json());
app.use(cors());

// 정적 파일 서유 (HTML, CSS, JS 폴더 연결)
app.use(express.static(path.join(__dirname)));

// SQLite DB 연결 (메모리 또는 파일)
const db = new sqlite3.Database('./tgather.db', (err) => {
    if (err) console.error('DB 연결 실패:', err.message);
    else console.log('SQLite DB 연결 성공');
});

// USER 테이블 생성 (없을 경우)
db.run(`CREATE TABLE IF NOT EXISTS USER (
    user_id TEXT PRIMARY KEY,
    password TEXT NOT NULL,
    real_name TEXT,
    phone TEXT,
    email TEXT,
    is_verified INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)`);

// 1. 회원가입 API
app.post('/api/signup', (req, res) => {
    const { user_id, password, real_name, phone, email } = req.body;

    const query = `INSERT INTO USER (user_id, password, real_name, phone, email, is_verified) VALUES (?, ?, ?, ?, ?, 1)`;
    db.run(query, [user_id, password, real_name, phone, email], function(err) {
        if (err) {
            if (err.message.includes('UNIQUE constraint failed')) {
                return res.status(400).json({ success: false, message: '이미 존재하는 아이디입니다.' });
            }
            return res.status(500).json({ success: false, message: '회원가입 중 오류가 발생했습니다.' });
        }
        res.json({ success: true, message: '회원가입이 완료되었습니다.' });
    });
});

// 2. 로그인 API (아이디/비밀번호 검증 분기)
app.post('/api/login', (req, res) => {
    const { user_id, password } = req.body;

    const query = `SELECT * FROM USER WHERE user_id = ?`;
    db.get(query, [user_id], (err, row) => {
        if (err) {
            return res.status(500).json({ success: false, message: '서버 오류 발생' });
        }

        // 1. 아이디가 존재하지 않을 때 -> 회원가입 유도
        if (!row) {
            return res.status(400).json({ 
                success: false, 
                errorType: 'NO_ID', 
                message: '회원가입을 진행해주세요.' 
            });
        }

        // 2. 아이디는 맞으나 비밀번호가 틀렸을 때
        if (row.password !== password) {
            return res.status(400).json({ 
                success: false, 
                errorType: 'WRONG_PW', 
                message: '비밀번호를 확인하세요.' 
            });
        }

        // 3. 아이디와 비밀번호 모두 일치
        res.json({ success: true, message: '로그인이 되었습니다.' });
    });
});

app.listen(3000, () => {
    console.log('서버 실행 중: http://localhost:3000');
});
// 아이디 중복 확인 API
app.get('/api/check-id', (req, res) => {
    const { user_id } = req.query;
    
    const query = `SELECT * FROM USER WHERE user_id = ?`;
    db.get(query, [user_id], (err, row) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '데이터베이스 오류가 발생했습니다.' });
      }
      
      // 이미 존재하는 아이디가 있다면 exists: true 반환
      if (row) {
        res.json({ exists: true });
      } else {
        res.json({ exists: false });
      }
    });
  });