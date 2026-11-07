
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();

const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'tgather.db');

app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: false }));

// ======================================
// 1. 데이터베이스 연결
// ======================================

const db = new sqlite3.Database(DB_PATH, (err) => {
    if (err) {
        console.error('데이터베이스 연결 실패:', err.message);
    } else {
        console.log('SQLite 데이터베이스 연결 성공');
    }
});

db.run('PRAGMA busy_timeout = 5000');

db.serialize(() => {
    db.run(`
        CREATE TABLE IF NOT EXISTS USER (
            user_id TEXT PRIMARY KEY,
            password TEXT NOT NULL,
            real_name TEXT NOT NULL,
            phone TEXT NOT NULL UNIQUE,
            email TEXT NOT NULL,
            gender TEXT,
            age INTEGER,
            is_verified INTEGER DEFAULT 0,
            created_at TEXT
        )
    `, (err) => {
        if (err) {
            console.error('USER 테이블 생성 실패:', err.message);
        } else {
            console.log('USER 테이블 준비 완료');
        }
    });
});

// ======================================
// 2. 데이터베이스 공통 함수
// ======================================

function dbGet(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) reject(err);
            else resolve(row);
        });
    });
}

function dbRun(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function(err) {
            if (err) reject(err);
            else resolve(this);
        });
    });
}

// ======================================
// 3. 서버 상태 확인
// ======================================

app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        message: 'T-Gather 서버가 정상적으로 작동 중입니다.'
    });
});

// ======================================
// 4. 아이디 중복 확인
// ======================================

app.get('/api/check-id', async (req, res) => {
    try {
        const userId = String(req.query.user_id || '').trim();

        if (!/^[a-zA-Z0-9]{6,12}$/.test(userId)) {
            return res.status(400).json({
                exists: false,
                message: '아이디는 영문과 숫자 조합 6~12자여야 합니다.'
            });
        }

        const user = await dbGet(
            'SELECT user_id FROM USER WHERE user_id = ?',
            [userId]
        );

        res.json({
            exists: Boolean(user)
        });

    } catch (err) {
        console.error('아이디 중복 확인 오류:', err);

        res.status(500).json({
            message: '아이디 중복 확인 중 서버 오류가 발생했습니다.'
        });
    }
});

// ======================================
// 5. 전화번호 중복 확인
// ======================================

app.get('/api/check-phone', async (req, res) => {
    try {
        const phone = String(req.query.phone || '').trim();

        if (!/^01[0-9]{8,9}$/.test(phone)) {
            return res.status(400).json({
                exists: false,
                message: '올바른 전화번호를 입력해 주세요.'
            });
        }

        const user = await dbGet(
            'SELECT phone FROM USER WHERE phone = ?',
            [phone]
        );

        res.json({
            exists: Boolean(user)
        });

    } catch (err) {
        console.error('전화번호 중복 확인 오류:', err);

        res.status(500).json({
            message: '전화번호 확인 중 오류가 발생했습니다.'
        });
    }
});

// ======================================
// 6. 회원가입
// ======================================

app.post('/api/signup', async (req, res) => {
    try {
        const {
            user_id,
            password,
            real_name,
            phone,
            email,
            rrn1,
            rrn2First,
            verificationToken
        } = req.body;

        // 필수 항목 검사
        if (
            !user_id ||
            !password ||
            !real_name ||
            !phone ||
            !email ||
            !rrn1 ||
            !rrn2First
        ) {
            return res.status(400).json({
                message: '모든 필수 정보를 입력해 주세요.'
            });
        }

        // 아이디 검사
        if (!/^[a-zA-Z0-9]{6,12}$/.test(user_id)) {
            return res.status(400).json({
                message: '아이디 형식이 올바르지 않습니다.'
            });
        }

        // 비밀번호 검사
        if (password.length < 8 || password.length > 72) {
            return res.status(400).json({
                message: '비밀번호는 8~72자로 입력해 주세요.'
            });
        }

        // 이름 검사
        if (
            typeof real_name !== 'string' ||
            real_name.trim().length < 2 ||
            real_name.trim().length > 50
        ) {
            return res.status(400).json({
                message: '이름을 올바르게 입력해 주세요.'
            });
        }

        // 전화번호 검사
        if (!/^01[0-9]{8,9}$/.test(phone)) {
            return res.status(400).json({
                message: '전화번호 형식이 올바르지 않습니다.'
            });
        }

        // 이메일 검사
        if (
            typeof email !== 'string' ||
            email.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ) {
            return res.status(400).json({
                message: '이메일 형식이 올바르지 않습니다.'
            });
        }

        // 주민등록번호 입력 형식 검사
        if (
            !/^[0-9]{6}$/.test(rrn1) ||
            !/^[1-8]$/.test(rrn2First)
        ) {
            return res.status(400).json({
                message: '주민등록번호 입력값이 올바르지 않습니다.'
            });
        }

        // 생년월일 계산
        const yy = Number(rrn1.substring(0, 2));
        const mm = Number(rrn1.substring(2, 4));
        const dd = Number(rrn1.substring(4, 6));

        const is2000s = ['3', '4', '7', '8'].includes(rrn2First);
        const fullYear = (is2000s ? 2000 : 1900) + yy;

        const birthDate = new Date(fullYear, mm - 1, dd);

        if (
            birthDate.getFullYear() !== fullYear ||
            birthDate.getMonth() !== mm - 1 ||
            birthDate.getDate() !== dd ||
            birthDate > new Date()
        ) {
            return res.status(400).json({
                message: '유효하지 않은 생년월일입니다.'
            });
        }

        // 성별 계산
        const gender = ['1', '3', '5', '7'].includes(rrn2First)
            ? '남성'
            : '여성';

        // 나이 계산
        const today = new Date();

        let age = today.getFullYear() - fullYear;

        if (
            today.getMonth() < mm - 1 ||
            (
                today.getMonth() === mm - 1 &&
                today.getDate() < dd
            )
        ) {
            age--;
        }

        // 개발용 인증은 서버가 발급한 토큰을 검증하지 않으므로
        // 실제 인증된 회원으로 간주하지 않는다.
        if (process.env.NODE_ENV === 'production') {
            return res.status(403).json({
                message: '실제 본인인증 시스템 연동이 필요합니다.'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const createdAt = new Date().toISOString();

        await dbRun(`
            INSERT INTO USER (
                user_id,
                password,
                real_name,
                phone,
                email,
                gender,
                age,
                is_verified,
                created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
        `, [
            user_id,
            hashedPassword,
            real_name.trim(),
            phone,
            email.trim(),
            gender,
            age,
            createdAt
        ]);

        res.status(201).json({
            success: true,
            message: '회원가입이 완료되었습니다.',
            gender,
            age
        });

    } catch (err) {
        console.error('회원가입 오류:', err);

        if (err.code === 'SQLITE_CONSTRAINT') {
            return res.status(409).json({
                message: '이미 사용 중인 아이디 또는 전화번호입니다.'
            });
        }

        res.status(500).json({
            message: '회원가입 중 서버 오류가 발생했습니다.'
        });
    }
});

// ======================================
// 7. 로그인
// ======================================

app.post('/api/login', async (req, res) => {
    try {
        const user_id = String(req.body.user_id || '').trim();
        const password = String(req.body.password || '');

        if (!user_id || !password) {
            return res.status(400).json({
                message: '아이디와 비밀번호를 입력해 주세요.'
            });
        }

        const user = await dbGet(
            'SELECT * FROM USER WHERE user_id = ?',
            [user_id]
        );

        if (!user) {
            return res.status(401).json({
                errorType: 'NO_ID',
                message: '가입되지 않은 아이디입니다.'
            });
        }

        const match = await bcrypt.compare(
            password,
            user.password
        );

        if (!match) {
            return res.status(401).json({
                errorType: 'WRONG_PW',
                message: '비밀번호가 일치하지 않습니다.'
            });
        }

        res.json({
            success: true,
            message: '로그인에 성공했습니다.',
            user: {
                user_id: user.user_id,
                real_name: user.real_name
            }
        });

    } catch (err) {
        console.error('로그인 오류:', err);

        res.status(500).json({
            message: '로그인 중 서버 오류가 발생했습니다.'
        });
    }
});

// ======================================
// 8. 테스트용 DB 초기화
// ======================================


// ==========================================
// 5. 테스트용 DB 전체 회원정보 초기화
// ==========================================

app.get('/api/reset-db', (req, res) => {

    console.log('[DB 초기화] 요청 수신');

    db.run('DELETE FROM USER', function(err) {

        if (err) {

            console.error('[DB 초기화 실패]', err.message);

            return res.status(500).json({
                success: false,
                message: 'DB 초기화 중 오류가 발생했습니다.'
            });

        }

        console.log(
            `[DB 초기화 성공] 삭제된 회원 수: ${this.changes}`
        );

        res.status(200).json({

            success: true,

            deletedCount: this.changes,

            message: `DB 초기화 완료! 총 ${this.changes}명의 회원정보가 삭제되었습니다.`

        });

    });

});


// ======================================
// 9. 정적 파일 제공
// ======================================

app.use(express.static(__dirname));

// ======================================
// 10. 존재하지 않는 API 처리
// ======================================

app.use('/api', (req, res) => {
    res.status(404).json({
        message: '요청한 API를 찾을 수 없습니다.'
    });
});

// ======================================
// 11. 오류 처리
// ======================================

app.use((err, req, res, next) => {
    console.error('서버 오류:', err);

    res.status(500).json({
        message: '서버 내부 오류가 발생했습니다.'
    });
});

// ======================================
// 12. 서버 실행
// ======================================

const server = app.listen(PORT, '0.0.0.0', () => {
    console.log('');
    console.log('================================');
    console.log('T-Gather 서버 실행 성공');
    console.log('================================');
    console.log(`포트: ${PORT}`);
    console.log(`접속 주소: http://localhost:${PORT}`);
    console.log('================================');
});

// 서버 종료
process.on('SIGINT', () => {
    server.close(() => {
        db.close(() => {
            console.log('서버 및 DB 연결 종료');
            process.exit(0);
        });
    });
});
